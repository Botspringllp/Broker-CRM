import crypto from "crypto";
import { prisma } from "../db";
import { TenantContext } from "../tenant-context";
import { assertPermission } from "../permissions";
import { ForbiddenError, NotFoundError, ValidationError } from "../errors";
import {
  MediaType,
  MediaStorageProvider,
  PropertyMedia,
  UserRole,
  AssignmentStatus,
  PropertyVerificationStatus,
} from "@prisma/client";
import {
  getStorageAdapter,
  validateImageBuffer,
  MAX_PHOTO_FILE_SIZE_BYTES,
  MAX_PHOTO_BATCH_COUNT,
  StoredFileData,
} from "../storage";

export { MAX_PHOTO_FILE_SIZE_BYTES, MAX_PHOTO_BATCH_COUNT };

function isServerlessRuntime(): boolean {
  return Boolean(
    process.env.VERCEL === "1" ||
      process.env.VERCEL_ENV ||
      process.cwd().startsWith("/var/task")
  );
}

export interface ParsedYouTubeVideo {
  videoId: string;
  canonicalUrl: string;
  embedUrl: string;
  thumbnailUrl: string;
}

/**
 * Validates and parses public or unlisted YouTube URLs.
 * Supports standard watch, short youtu.be, and shorts URLs.
 * Strictly validates hostname and 11-character video ID.
 */
export function validateAndParseYouTubeUrl(rawUrl: string): ParsedYouTubeVideo {
  if (!rawUrl || typeof rawUrl !== "string") {
    throw new ValidationError("YouTube URL is required.");
  }

  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ValidationError("Invalid video URL format. Please provide a valid URL.");
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new ValidationError("Video URL must use HTTPS.");
  }

  const hostname = parsed.hostname.toLowerCase();
  let videoId: string | null = null;

  if (
    hostname === "youtube.com" ||
    hostname === "www.youtube.com" ||
    hostname === "m.youtube.com"
  ) {
    if (parsed.pathname === "/watch") {
      videoId = parsed.searchParams.get("v");
    } else if (parsed.pathname.startsWith("/shorts/")) {
      const parts = parsed.pathname.split("/").filter(Boolean);
      videoId = parts[1] || null;
    } else if (parsed.pathname.startsWith("/embed/")) {
      const parts = parsed.pathname.split("/").filter(Boolean);
      videoId = parts[1] || null;
    }
  } else if (hostname === "youtu.be") {
    const parts = parsed.pathname.split("/").filter(Boolean);
    videoId = parts[0] || null;
  } else {
    throw new ValidationError(
      "Only official YouTube links (youtube.com, youtu.be) are supported for property walkthrough videos."
    );
  }

  if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
    throw new ValidationError(
      "Could not extract a valid 11-character YouTube video ID. Please check the video link."
    );
  }

  return {
    videoId,
    canonicalUrl: `https://www.youtube.com/watch?v=${videoId}`,
    embedUrl: `https://www.youtube.com/embed/${videoId}`,
    thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
  };
}

/**
 * Checks that the property belongs to the tenant, and that if the caller is
 * an operational role (TELECALLER, FIELD_VERIFIER, FIELD_SALES_AGENT), they
 * have authorized record-level access based on active assignments or active pool status.
 */
async function verifyPropertyAccess(
  context: TenantContext,
  propertyId: string,
  mode: "read" | "write" = "write"
): Promise<{ id: string; tenantId: string }> {
  // 1. Root platform super admin and CRM tenant admin have zero operational access to property photos
  if (
    context.role === UserRole.PLATFORM_SUPER_ADMIN ||
    context.role === UserRole.CRM_TENANT_ADMIN
  ) {
    throw new NotFoundError("Target property not found in your brokerage.");
  }

  const property = await prisma.property.findFirst({
    where: {
      id: propertyId,
      tenantId: context.tenantId, // STRICT TENANT ISOLATION
    },
    select: {
      id: true,
      tenantId: true,
      submittingAgentId: true,
      isActiveSupply: true,
      availabilityStatus: true,
      assignments: {
        where: {
          status: AssignmentStatus.ACTIVE,
        },
        select: {
          assignedUserId: true,
        },
      },
      verifications: {
        where: {
          status: {
            in: [
              PropertyVerificationStatus.ASSIGNED,
              PropertyVerificationStatus.IN_PROGRESS,
              PropertyVerificationStatus.SUBMITTED,
              PropertyVerificationStatus.APPROVED,
            ],
          },
        },
        select: {
          verifierId: true,
          status: true,
        },
      },
    },
  });

  if (!property) {
    throw new NotFoundError("Target property not found in your brokerage.");
  }

  if (mode === "write") {
    // Telecallers may only upload media to actively assigned properties
    if (context.role === UserRole.TELECALLER) {
      const isAssigned = property.assignments.some(
        (a) => a.assignedUserId === context.userId
      );
      if (!isAssigned) {
        throw new ForbiddenError(
          "Telecallers may only upload or manage media for properties actively assigned to them."
        );
      }
    }

    // Field Verifiers may only upload media for properties actively assigned to them,
    // where they have an active verification task, or where they are the submitter
    if (context.role === UserRole.FIELD_VERIFIER) {
      const isAssigned = property.assignments.some(
        (a) => a.assignedUserId === context.userId
      );
      const hasActiveVerification = property.verifications.some(
        (v) => v.verifierId === context.userId
      );
      const isSubmitter = property.submittingAgentId === context.userId;

      if (!isAssigned && !hasActiveVerification && !isSubmitter) {
        throw new ForbiddenError(
          "Field Verifiers may only upload or manage media for properties actively assigned to them."
        );
      }
    }
  } else {
    // mode === "read"
    // Broker Owner and Team Leader have full read access to all tenant properties
    if (context.role === UserRole.BROKER_OWNER || context.role === UserRole.TEAM_LEADER) {
      return { id: property.id, tenantId: property.tenantId };
    }

    // Telecallers may only view media for actively assigned properties,
    // OR properties in Active Supply Pool (for buyer matching / client presentation)
    if (context.role === UserRole.TELECALLER) {
      const isAssigned = property.assignments.some(
        (a) => a.assignedUserId === context.userId
      );
      const isAvailableInPool =
        property.isActiveSupply && property.availabilityStatus === "AVAILABLE";
      if (!isAssigned && !isAvailableInPool) {
        throw new NotFoundError("Target property not found in your brokerage.");
      }
    }

    // Field Verifiers may only view media for properties actively assigned to them,
    // where they have a verification task, or where they are the submitter
    if (context.role === UserRole.FIELD_VERIFIER) {
      const isAssigned = property.assignments.some(
        (a) => a.assignedUserId === context.userId
      );
      const hasVerification = property.verifications.some(
        (v) => v.verifierId === context.userId
      );
      const isSubmitter = property.submittingAgentId === context.userId;

      if (!isAssigned && !hasVerification && !isSubmitter) {
        throw new NotFoundError("Target property not found in your brokerage.");
      }
    }

    // Field Sales Agents may only view media for properties in Active Supply Pool
    if (context.role === UserRole.FIELD_SALES_AGENT) {
      const isAvailableInPool =
        property.isActiveSupply && property.availabilityStatus === "AVAILABLE";
      if (!isAvailableInPool) {
        throw new NotFoundError("Target property not found in your brokerage.");
      }
    }
  }

  return { id: property.id, tenantId: property.tenantId };
}

/**
 * Adds a validated property photo to storage and persists metadata in database.
 * Uses compensation to remove stored file if database transaction fails.
 */
export async function addPropertyPhoto(
  context: TenantContext,
  params: {
    propertyId: string;
    fileBuffer: Buffer;
    originalFilename?: string;
    caption?: string;
    verificationId?: string;
  }
): Promise<PropertyMedia> {
  assertPermission(context, "supply:upload_media");
  const property = await verifyPropertyAccess(context, params.propertyId);

  // If verificationId is supplied, validate it belongs to this property and tenant
  if (params.verificationId) {
    const verification = await prisma.propertyVerification.findFirst({
      where: {
        id: params.verificationId,
        propertyId: property.id,
        tenantId: context.tenantId,
      },
      select: { id: true, verifierId: true, status: true },
    });

    if (!verification) {
      throw new NotFoundError("Associated verification record not found.");
    }

    if (context.role === UserRole.FIELD_VERIFIER && verification.verifierId !== context.userId) {
      throw new ForbiddenError(
        "Field Verifier may only attach evidence to their own verification task."
      );
    }
  }

  // Validate photo buffer and file signature (magic bytes)
  const validation = validateImageBuffer(params.fileBuffer);
  if (!validation.isValid) {
    throw new ValidationError(validation.error || "Invalid image file.");
  }

  // Calculate next display order
  const highestOrder = await prisma.propertyMedia.findFirst({
    where: {
      tenantId: context.tenantId,
      propertyId: property.id,
    },
    orderBy: { displayOrder: "desc" },
    select: { displayOrder: true },
  });
  const nextDisplayOrder = (highestOrder?.displayOrder ?? -1) + 1;

  // Generate safe storage key and media ID
  const mediaId = crypto.randomUUID();
  const storageAdapter = getStorageAdapter();

  const saved = await storageAdapter.savePhoto({
    fileId: mediaId,
    tenantId: context.tenantId,
    propertyId: property.id,
    buffer: params.fileBuffer,
    mimeType: validation.mimeType,
    extension: validation.extension,
  });

  // Persist record in database. If DB insert fails, cleanup file from storage
  const persistedUrl = isServerlessRuntime()
    ? `data:${validation.mimeType};base64,${params.fileBuffer.toString("base64")}`
    : `/api/media/${mediaId}`;

  try {
    const record = await prisma.propertyMedia.create({
      data: {
        id: mediaId,
        tenantId: context.tenantId, // STRICT SERVER-DERIVED TENANT
        propertyId: property.id,
        uploadedById: context.userId, // STRICT SERVER-DERIVED UPLOADER
        verificationId: params.verificationId || null,
        mediaType: MediaType.PHOTO,
        storageProvider: MediaStorageProvider.OBJECT_STORAGE,
        url: persistedUrl, // Authenticated serving route (or inline data URI in serverless)
        caption: params.caption?.trim() || null,
        displayOrder: nextDisplayOrder,
      },
    });

    return record;
  } catch (dbErr) {
    // Compensation cleanup
    await storageAdapter.deletePhoto(saved.storageKey);
    throw dbErr;
  }
}

/**
 * Attaches an external YouTube walkthrough video link.
 */
export async function attachPropertyVideo(
  context: TenantContext,
  params: {
    propertyId: string;
    youtubeUrl: string;
    caption?: string;
  }
): Promise<PropertyMedia> {
  assertPermission(context, "supply:upload_media");
  const property = await verifyPropertyAccess(context, params.propertyId);

  const parsed = validateAndParseYouTubeUrl(params.youtubeUrl);

  const highestOrder = await prisma.propertyMedia.findFirst({
    where: {
      tenantId: context.tenantId,
      propertyId: property.id,
    },
    orderBy: { displayOrder: "desc" },
    select: { displayOrder: true },
  });
  const nextDisplayOrder = (highestOrder?.displayOrder ?? -1) + 1;

  const mediaId = crypto.randomUUID();

  return prisma.propertyMedia.create({
    data: {
      id: mediaId,
      tenantId: context.tenantId,
      propertyId: property.id,
      uploadedById: context.userId,
      mediaType: MediaType.VIDEO,
      storageProvider: MediaStorageProvider.YOUTUBE,
      url: parsed.canonicalUrl,
      caption: params.caption?.trim() || null,
      displayOrder: nextDisplayOrder,
    },
  });
}

/**
 * Lists all media for a property in ascending display order.
 */
export async function listPropertyMedia(
  context: TenantContext,
  propertyId: string
): Promise<
  (PropertyMedia & {
    uploadedBy: { id: string; name: string; role: string } | null;
  })[]
> {
  await verifyPropertyAccess(context, propertyId);

  return prisma.propertyMedia.findMany({
    where: {
      tenantId: context.tenantId,
      propertyId,
    },
    include: {
      uploadedBy: {
        select: {
          id: true,
          name: true,
          role: true,
        },
      },
    },
    orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
  });
}

/**
 * Deletes a property media item and its corresponding file on disk.
 */
export async function deletePropertyMedia(
  context: TenantContext,
  params: {
    propertyId: string;
    mediaId: string;
  }
): Promise<void> {
  assertPermission(context, "supply:upload_media");
  await verifyPropertyAccess(context, params.propertyId);

  const media = await prisma.propertyMedia.findFirst({
    where: {
      id: params.mediaId,
      propertyId: params.propertyId,
      tenantId: context.tenantId, // STRICT TENANT ISOLATION
    },
  });

  if (!media) {
    throw new NotFoundError("Media record not found in your brokerage.");
  }

  // Delete from database
  await prisma.propertyMedia.delete({
    where: { id: media.id },
  });

  // If local object storage, delete physical file
  if (media.storageProvider === MediaStorageProvider.OBJECT_STORAGE) {
    const storageAdapter = getStorageAdapter();
    // Storage key convention: {tenantId}/{propertyId}/{filename}
    // We search and remove files matching {tenantId}/{propertyId}/{media.id}.*
    const tenantClean = context.tenantId.replace(/[^a-zA-Z0-9_-]/g, "");
    const propertyClean = params.propertyId.replace(/[^a-zA-Z0-9_-]/g, "");

    // Check extensions
    for (const ext of ["jpg", "png", "webp", "jpeg"]) {
      const key = `${tenantClean}/${propertyClean}/${media.id}.${ext}`;
      await storageAdapter.deletePhoto(key);
    }
  }
}

/**
 * Updates the display ordering of property media items.
 */
export async function reorderPropertyMedia(
  context: TenantContext,
  params: {
    propertyId: string;
    mediaIdsInOrder: string[];
  }
): Promise<void> {
  assertPermission(context, "supply:upload_media");
  await verifyPropertyAccess(context, params.propertyId);

  if (!params.mediaIdsInOrder || params.mediaIdsInOrder.length === 0) {
    return;
  }

  await prisma.$transaction(
    params.mediaIdsInOrder.map((mediaId, index) =>
      prisma.propertyMedia.updateMany({
        where: {
          id: mediaId,
          propertyId: params.propertyId,
          tenantId: context.tenantId,
        },
        data: {
          displayOrder: index,
        },
      })
    )
  );
}

/**
 * Retrieves the stored photo buffer for the authenticated media endpoint.
 */
export async function getPropertyPhotoForServing(
  context: TenantContext,
  mediaId: string
): Promise<StoredFileData> {
  const media = await prisma.propertyMedia.findFirst({
    where: {
      id: mediaId,
      tenantId: context.tenantId, // STRICT TENANT ISOLATION
    },
  });

  if (!media) {
    throw new NotFoundError("Requested photo not found.");
  }

  if (media.mediaType !== MediaType.PHOTO) {
    throw new ValidationError("Requested media is not a photo.");
  }

  // Enforce record-level property authorization
  await verifyPropertyAccess(context, media.propertyId, "read");

  // Support inline data URLs stored in serverless environments where disk is ephemeral
  if (media.url.startsWith("data:")) {
    const match = media.url.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
    if (match) {
      const buffer = Buffer.from(match[2], "base64");
      return {
        buffer,
        mimeType: match[1],
        sizeBytes: buffer.length,
      };
    }
  }

  const storageAdapter = getStorageAdapter();
  const tenantClean = media.tenantId.replace(/[^a-zA-Z0-9_-]/g, "");
  const propertyClean = media.propertyId.replace(/[^a-zA-Z0-9_-]/g, "");

  // Try finding file with valid extension
  for (const ext of ["jpg", "png", "webp", "jpeg"]) {
    const key = `${tenantClean}/${propertyClean}/${media.id}.${ext}`;
    try {
      return await storageAdapter.readPhoto(key);
    } catch {
      // Continue searching
    }
  }

  throw new NotFoundError("Image file not found on disk.");
}

