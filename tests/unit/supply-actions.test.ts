import { describe, it, expect, vi, beforeEach } from "vitest";
import { UserRole, MediaType, MediaStorageProvider } from "@prisma/client";
import { TenantContext } from "@/server/tenant-context";

// Mock next/cache
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

// Mock requireTenantContext
vi.mock("@/server/tenant-context", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/tenant-context")>();
  return {
    ...actual,
    requireTenantContext: vi.fn(),
  };
});

// Mock DAL media functions
vi.mock("@/server/dal/media", () => ({
  addPropertyPhoto: vi.fn(),
  attachPropertyVideo: vi.fn(),
  deletePropertyMedia: vi.fn(),
  reorderPropertyMedia: vi.fn(),
  MAX_PHOTO_BATCH_COUNT: 10,
}));

// Mock DAL properties functions
vi.mock("@/server/dal/properties", () => ({
  createProperty: vi.fn(),
  editProperty: vi.fn(),
  checkDuplicateProperty: vi.fn(),
  logPropertyCall: vi.fn(),
  getPropertyById: vi.fn(),
  assignPropertyManually: vi.fn(),
  assignPropertyRoundRobin: vi.fn(),
  listEligibleTelecallers: vi.fn(),
  getPropertyAssignmentHistory: vi.fn(),
}));

import { revalidatePath } from "next/cache";
import { requireTenantContext } from "@/server/tenant-context";
import { addPropertyPhoto } from "@/server/dal/media";
import { getPropertyById } from "@/server/dal/properties";
import { uploadPropertyPhotosAction } from "@/app/supply/actions";

describe("Supply Validation Server Actions - Photo Upload & UI Refresh", () => {
  const mockContext: TenantContext = {
    userId: "user-broker-1",
    tenantId: "tenant-brokerage-1",
    role: UserRole.BROKER_OWNER,
    user: {
      id: "user-broker-1",
      email: "broker@apex.in",
      name: "Broker Owner",
      role: UserRole.BROKER_OWNER,
      tenantId: "tenant-brokerage-1",
      isActive: true,
    },
    session: {
      id: "sess-1",
      token: "tok-1",
      expiresAt: new Date(),
    },
  };

  const mockProperty = {
    id: "prop-123",
    tenantId: "tenant-brokerage-1",
    societyName: "Palm Springs",
    flatNumber: "402",
    localityName: "Golf Course Road",
    city: "Gurugram",
    preference: "SALE" as const,
    propertyType: "APARTMENT" as const,
    furnishingStatus: "FURNISHED" as const,
    constructionStatus: "READY_TO_MOVE" as const,
    bedroomCount: 3,
    bathroomCount: 3,
    balconyCount: 2,
    area: 1850,
    areaType: "SUPER_BUILT_UP" as const,
    price: 25000000,
    amenities: ["Lift", "Gym"],
    keyHolders: [],
    media: [],
    verificationJobs: [],
    assignments: [],
    callLogs: [],
    isFieldVerified: false,
    validationStatus: "VALIDATED" as const,
    availabilityStatus: "AVAILABLE" as const,
    isActiveSupply: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    submittingAgentId: "user-broker-1",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireTenantContext).mockResolvedValue(mockContext);
    vi.mocked(getPropertyById).mockResolvedValue(mockProperty as unknown as Awaited<ReturnType<typeof getPropertyById>>);
  });

  it("successfully uploads photos using the 'photos' FormData field name", async () => {
    vi.mocked(addPropertyPhoto).mockResolvedValue({
      id: "media-1",
      propertyId: "prop-123",
      tenantId: "tenant-brokerage-1",
      uploadedById: "user-broker-1",
      verificationId: null,
      mediaType: MediaType.PHOTO,
      storageProvider: MediaStorageProvider.OBJECT_STORAGE,
      url: "/api/properties/media/media-1",
      caption: "Living room",
      displayOrder: 0,
      createdAt: new Date(),
    });

    const formData = new FormData();
    formData.append("propertyId", "prop-123");
    formData.append("caption", "Living room");

    const dummyFile = new File(["dummy image content"], "living-room.jpg", {
      type: "image/jpeg",
    });
    formData.append("photos", dummyFile);

    const result = await uploadPropertyPhotosAction(formData);

    expect(result.success).toBe(true);
    expect(result.uploadedCount).toBe(1);
    expect(addPropertyPhoto).toHaveBeenCalledWith(
      mockContext,
      expect.objectContaining({
        propertyId: "prop-123",
        originalFilename: "living-room.jpg",
        caption: "Living room",
      })
    );
    expect(revalidatePath).toHaveBeenCalledWith("/supply");
    expect(revalidatePath).toHaveBeenCalledWith("/supply/prop-123");
    expect(revalidatePath).toHaveBeenCalledWith("/supply/active");
  });

  it("successfully uploads photos using the legacy 'files' FormData field name", async () => {
    vi.mocked(addPropertyPhoto).mockResolvedValue({
      id: "media-2",
      propertyId: "prop-123",
      tenantId: "tenant-brokerage-1",
      uploadedById: "user-broker-1",
      verificationId: null,
      mediaType: MediaType.PHOTO,
      storageProvider: MediaStorageProvider.OBJECT_STORAGE,
      url: "/api/properties/media/media-2",
      caption: "Balcony view",
      displayOrder: 1,
      createdAt: new Date(),
    });

    const formData = new FormData();
    formData.append("propertyId", "prop-123");
    formData.append("caption", "Balcony view");

    const dummyFile = new File(["dummy file content 2"], "balcony.png", {
      type: "image/png",
    });
    formData.append("files", dummyFile);

    const result = await uploadPropertyPhotosAction(formData);

    expect(result.success).toBe(true);
    expect(result.uploadedCount).toBe(1);
    expect(addPropertyPhoto).toHaveBeenCalledWith(
      mockContext,
      expect.objectContaining({
        propertyId: "prop-123",
        originalFilename: "balcony.png",
      })
    );
  });

  it("returns error when neither 'photos' nor 'files' contain valid files", async () => {
    const formData = new FormData();
    formData.append("propertyId", "prop-123");

    const result = await uploadPropertyPhotosAction(formData);

    expect(result.success).toBe(false);
    expect(result.error).toBe("Please select at least one photo to upload.");
    expect(addPropertyPhoto).not.toHaveBeenCalled();
  });

  it("returns error when propertyId is missing", async () => {
    const formData = new FormData();
    const dummyFile = new File(["dummy content"], "test.jpg", { type: "image/jpeg" });
    formData.append("photos", dummyFile);

    const result = await uploadPropertyPhotosAction(formData);

    expect(result.success).toBe(false);
    expect(result.error).toBe("Property ID is required.");
    expect(addPropertyPhoto).not.toHaveBeenCalled();
  });
});
