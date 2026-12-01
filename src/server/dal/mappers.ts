import { Property, Lead, SiteVisit, PropertyVerificationView, LeadChangeLogItem, KeyHolder } from "@/types/crm";
import {
  Prisma,
  Property as PrismaProperty,
  KeyHolder as PrismaKeyHolder,
  PropertyMedia as PrismaPropertyMedia,
  Lead as PrismaLead,
  LeadRequirement as PrismaLeadRequirement,
  Enquiry as PrismaEnquiry,
  CallLog as PrismaCallLog,
  SiteVisit as PrismaSiteVisit,
  SiteVisitItem as PrismaSiteVisitItem,
  SiteVisitScheduleHistory as PrismaSiteVisitScheduleHistory,
  Locality as PrismaLocality,
  LeadRequirementLocality as PrismaLeadRequirementLocality,
  LeadChangeLog as PrismaLeadChangeLog,
  User as PrismaUser,
  Assignment as PrismaAssignment,
} from "@prisma/client";

export function formatIndianCurrency(amount: number, isRent = false): string {
  if (amount >= 10000000) {
    return `₹${(amount / 10000000).toFixed(2)} Cr`;
  }
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(2)} L`;
  }
  return `₹${amount.toLocaleString("en-IN")}${isRent ? " / mo" : ""}`;
}

export function formatIndianDateTime(date: Date | string | null | undefined): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

type FullPrismaProperty = PrismaProperty & {
  keyHolders?: PrismaKeyHolder[];
  media?: PrismaPropertyMedia[];
  callLogs?: (PrismaCallLog & { caller?: PrismaUser | null; callerUser?: PrismaUser | null })[];
  siteVisitItems?: PrismaSiteVisitItem[];
  assignments?: (PrismaAssignment & {
    assignedUser?: PrismaUser | null;
    assignedByUser?: PrismaUser | null;
  })[];
};

export function mapPrismaPropertyToView(p: FullPrismaProperty): Property {
  const priceNum = p.price !== null ? Number(p.price) : null;
  const areaNum = p.area !== null ? Number(p.area) : null;

  const keyHolderData = p.keyHolders && p.keyHolders.length > 0 ? p.keyHolders[0] : null;

  return {
    id: p.id,
    flatNumber: p.flatNumber ?? null,
    societyName: p.societyName ?? null,
    locality: p.localityName ?? null,
    city: p.city ?? null,
    preference: p.preference === "SALE" ? "Sale" : p.preference === "RENT" ? "Rent" : null,
    furnishingStatus:
      p.furnishingStatus === "FURNISHED"
        ? "Furnished"
        : p.furnishingStatus === "SEMI_FURNISHED"
        ? "Semi-furnished"
        : p.furnishingStatus === "UNFURNISHED"
        ? "Unfurnished"
        : null,
    propertyType:
      p.propertyType === "INDEPENDENT_HOUSE"
        ? "Independent House"
        : p.propertyType === "BUILDER_FLOOR"
        ? "Builder Floor"
        : p.propertyType === "APARTMENT"
        ? "Apartment"
        : p.propertyType === "VILLA"
        ? "Villa"
        : p.propertyType === "PLOT"
        ? "Plot"
        : null,
    area: areaNum,
    areaType:
      p.areaType === "BUILT_UP"
        ? "Built-up"
        : p.areaType === "SUPER_BUILT_UP"
        ? "Super built-up"
        : p.areaType === "CARPET"
        ? "Carpet"
        : null,
    bedroomCount: p.bedroomCount ?? null,
    bathroomCount: p.bathroomCount ?? null,
    balconyCount: p.balconyCount ?? 0,
    price: priceNum,
    priceFormatted: priceNum !== null ? formatIndianCurrency(priceNum, p.preference === "RENT") : "Price not set",
    amenities: p.amenities ?? [],
    constructionStatus:
      p.constructionStatus === "READY_TO_MOVE"
        ? "Ready to Move"
        : p.constructionStatus === "UNDER_CONSTRUCTION"
        ? "Under Construction"
        : null,
    ownerName: p.ownerName,
    ownerMobile: p.ownerMobile,
    ownerWillingnessConfirmed: p.ownerWillingnessConfirmed ?? false,
    keyHolder: keyHolderData
      ? {
          name: keyHolderData.name,
          mobile: keyHolderData.mobile,
          persona:
            keyHolderData.persona === "GUARD"
              ? "Guard"
              : keyHolderData.persona === "MAINTENANCE_OFFICE"
              ? "Maintenance Office"
              : keyHolderData.persona === "NEIGHBOUR"
              ? "Neighbour"
              : keyHolderData.persona === "OWNER"
              ? "Owner"
              : "Other",
          notes: keyHolderData.notes || undefined,
        }
      : {
          name: "Not assigned",
          mobile: "-",
          persona: "Other",
        },
    validationStatus:
      p.validationStatus === "VALIDATED"
        ? "Validated"
        : p.validationStatus === "IN_VALIDATION"
        ? "In Validation"
        : p.validationStatus === "MANDATE_DECLINED"
        ? "Mandate Declined"
        : "Not Validated",
    availabilityStatus:
      p.availabilityStatus === "AVAILABLE"
        ? "Available"
        : p.availabilityStatus === "SOLD"
        ? "Sold"
        : p.availabilityStatus === "RENTED"
        ? "Rented"
        : "Temporarily Unavailable",
    isActiveSupply: p.isActiveSupply,
    currentDisposition: p.callLogs?.[0]?.propertyDisposition
      ? p.callLogs[0].propertyDisposition.replace(/_/g, " ")
      : "Not Called",
    callHistory:
      p.callLogs?.map((c) => {
        const calledDate = new Date(c.calledAt);
        const formattedCalledAt = !isNaN(calledDate.getTime())
          ? calledDate.toLocaleString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              hour12: true,
            })
          : "Recently";

        let formattedCallback: string | undefined;
        if (c.callbackScheduledAt) {
          const cbDate = new Date(c.callbackScheduledAt);
          if (!isNaN(cbDate.getTime())) {
            formattedCallback = cbDate.toLocaleString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              hour12: true,
            });
          }
        }

        return {
          id: c.id,
          calledAt: formattedCalledAt,
          callerName: c.caller?.name || c.callerUser?.name || "Caller",
          disposition: c.propertyDisposition ? c.propertyDisposition.replace(/_/g, " ") : "Called",
          notes: c.notes || "",
          callbackDate: formattedCallback,
        };
      }) || [],
    media:
      p.media?.map((m) => ({
        id: m.id,
        type: m.mediaType,
        url: m.url.startsWith("data:") ? `/api/media/${m.id}` : m.url,
        caption: m.caption || "",
        displayOrder: m.displayOrder,
        createdAt: m.createdAt ? new Date(m.createdAt).toISOString() : undefined,
      })) || [],
    rentedAt: p.rentedAt ? new Date(p.rentedAt).toISOString() : undefined,
    revalidationStatus:
      p.revalidationStatus === "DUE"
        ? "Due"
        : p.revalidationStatus === "IN_PROGRESS"
        ? "In Progress"
        : "None",
    visitCount: p.siteVisitItems?.length || 0,
    currentAssignment: (() => {
      const active = p.assignments?.find(
        (a) => a.status === "ACTIVE" && a.targetType === "PROPERTY"
      );
      if (!active) return null;
      const assignedDate = new Date(active.assignedAt);
      const formattedAssignedAt = !isNaN(assignedDate.getTime())
        ? assignedDate.toLocaleString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
          })
        : "Recently";

      return {
        id: active.id,
        assignedUserId: active.assignedUserId,
        assignedUserName: active.assignedUser?.name || "Telecaller",
        assignedByUserId: active.assignedByUserId,
        assignedByUserName: active.assignedByUser?.name || null,
        assignmentMethod:
          active.assignmentMethod === "ROUND_ROBIN"
            ? ("Round Robin" as const)
            : ("Manual" as const),
        status: "Active" as const,
        assignedAt: formattedAssignedAt,
        notes: active.notes || null,
      };
    })(),
    assignmentHistory:
      p.assignments?.map((a) => {
        const assignedDate = new Date(a.assignedAt);
        const formattedAssignedAt = !isNaN(assignedDate.getTime())
          ? assignedDate.toLocaleString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              hour12: true,
            })
          : "Recently";

        let formattedUnassignedAt: string | null = null;
        if (a.unassignedAt) {
          const uDate = new Date(a.unassignedAt);
          if (!isNaN(uDate.getTime())) {
            formattedUnassignedAt = uDate.toLocaleString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              hour12: true,
            });
          }
        }

        return {
          id: a.id,
          assignedUserId: a.assignedUserId,
          assignedUserName: a.assignedUser?.name || "Telecaller",
          assignedByUserId: a.assignedByUserId,
          assignedByUserName: a.assignedByUser?.name || null,
          assignmentMethod:
            a.assignmentMethod === "ROUND_ROBIN"
              ? ("Round Robin" as const)
              : ("Manual" as const),
          status:
            a.status === "ACTIVE"
              ? ("Active" as const)
              : a.status === "REASSIGNED"
              ? ("Reassigned" as const)
              : a.status === "COMPLETED"
              ? ("Completed" as const)
              : ("Cancelled" as const),
          assignedAt: formattedAssignedAt,
          unassignedAt: formattedUnassignedAt,
          notes: a.notes || null,
        };
      }) || [],
    isFieldVerified: p.isFieldVerified ?? false,
    fieldVerifiedAt: p.fieldVerifiedAt ? p.fieldVerifiedAt.toISOString() : null,
    validatedAt: p.validatedAt ? p.validatedAt.toISOString() : null,
    createdAt: p.createdAt ? p.createdAt.toISOString() : undefined,
    updatedAt: p.updatedAt ? p.updatedAt.toISOString() : undefined,
  };
}

type FullPrismaLead = PrismaLead & {
  requirement?:
    | (PrismaLeadRequirement & {
        localities?: (PrismaLeadRequirementLocality & { locality?: PrismaLocality | null })[];
      })
    | null;
  enquiries?: PrismaEnquiry[];
  callLogs?: (PrismaCallLog & { caller?: { id: string; name: string; role: string } | null })[];
  assignedTelecaller?: { id: string; name: string; email?: string } | null;
  assignments?: (PrismaAssignment & {
    assignedUser?: { id: string; name: string; email?: string } | null;
    assignedByUser?: { id: string; name: string; email?: string } | null;
  })[];
};

export function mapPrismaLeadToView(l: FullPrismaLead): Lead {
  const minB = Number(l.requirement?.minBudget || 0);
  const maxB = Number(l.requirement?.maxBudget || 0);

  return {
    id: l.id,
    name: l.name,
    primaryPhone: l.primaryPhone,
    alternatePhone: l.alternatePhone || undefined,
    email: l.email || undefined,
    status:
      l.status === "ACTIVE"
        ? "Active"
        : l.status === "INACTIVE"
        ? "Inactive"
        : "Not Yet Validated",
    unreachableCount: l.unreachableAttemptsCount,
    isDoNotContact: Boolean(l.isDoNotContact),
    originalSource: l.originalSource,
    sourceCreatedAt: new Date(l.sourceCreatedAt).toLocaleDateString("en-IN"),
    assignedTelecaller: l.assignedTelecaller?.name || "Unassigned",
    assignedTelecallerId: l.assignedTelecallerId || null,
    currentAssignment: (() => {
      const active = l.assignments?.find(
        (a) => a.status === "ACTIVE" && a.targetType === "LEAD"
      );
      if (!active) return null;
      const assignedDate = new Date(active.assignedAt);
      const formattedAssignedAt = !isNaN(assignedDate.getTime())
        ? formatIndianDateTime(assignedDate)
        : "Recently";

      return {
        id: active.id,
        assignedUserId: active.assignedUserId,
        assignedUserName: active.assignedUser?.name || l.assignedTelecaller?.name || "Telecaller",
        assignedByUserId: active.assignedByUserId,
        assignedByUserName: active.assignedByUser?.name || null,
        assignmentMethod:
          active.assignmentMethod === "ROUND_ROBIN"
            ? ("Round Robin" as const)
            : ("Manual" as const),
        status: "Active" as const,
        assignedAt: formattedAssignedAt,
        notes: active.notes || null,
      };
    })(),
    assignmentHistory:
      l.assignments
        ?.filter((a) => a.targetType === "LEAD")
        ?.map((a) => {
          const assignedDate = new Date(a.assignedAt);
          const formattedAssignedAt = !isNaN(assignedDate.getTime())
            ? formatIndianDateTime(assignedDate)
            : "Recently";
          const unassignedDate = a.unassignedAt ? new Date(a.unassignedAt) : null;
          const formattedUnassignedAt =
            unassignedDate && !isNaN(unassignedDate.getTime())
              ? formatIndianDateTime(unassignedDate)
              : null;

          return {
            id: a.id,
            assignedUserId: a.assignedUserId,
            assignedUserName: a.assignedUser?.name || "Telecaller",
            assignedByUserId: a.assignedByUserId,
            assignedByUserName: a.assignedByUser?.name || null,
            assignmentMethod:
              a.assignmentMethod === "ROUND_ROBIN"
                ? ("Round Robin" as const)
                : ("Manual" as const),
            status:
              a.status === "ACTIVE"
                ? ("Active" as const)
                : a.status === "REASSIGNED"
                ? ("Reassigned" as const)
                : a.status === "COMPLETED"
                ? ("Completed" as const)
                : ("Cancelled" as const),
            assignedAt: formattedAssignedAt,
            unassignedAt: formattedUnassignedAt,
            notes: a.notes || null,
          };
        }) || [],
    advertisedPropertyRef: l.enquiries?.[0]?.advertisedPropertyRef || undefined,
    advertisedPropertyVerified: l.enquiries?.[0]?.isVerifiedByCaller ?? false,
    advertisedPropertyNotes: l.enquiries?.[0]?.callerVerificationNotes || undefined,
    enquiries:
      l.enquiries?.map((e) => ({
        id: e.id,
        source: e.source,
        advertisedPropertyRef: e.advertisedPropertyRef || null,
        isVerifiedByCaller: Boolean(e.isVerifiedByCaller),
        callerVerificationNotes: e.callerVerificationNotes || null,
        enquiryDate: formatIndianDateTime(e.enquiryDate),
      })) || [],
    requirements: {
      minBudget: minB,
      maxBudget: maxB,
      budgetFormatted: `${formatIndianCurrency(minB)} - ${formatIndianCurrency(maxB)}`,
      city: l.requirement?.city || "Not Specified",
      localities:
        l.requirement?.localities
          ?.map((loc) => loc.locality?.name || "")
          .filter(Boolean) || [],
      societies: l.requirement?.societies || [],
      bedroomConfigurations: l.requirement?.bedroomConfigurations?.length
        ? l.requirement.bedroomConfigurations
        : l.requirement?.minBedrooms
        ? [`${l.requirement.minBedrooms} BHK`]
        : [],
      preference: l.requirement?.preference === "RENT" ? "Rent" : "Sale",
      propertyTypes: l.requirement?.propertyTypes || [],
      targetArea: l.requirement?.targetArea ? Number(l.requirement.targetArea) : null,
      minArea: l.requirement?.minArea ? Number(l.requirement.minArea) : null,
      maxArea: l.requirement?.maxArea ? Number(l.requirement.maxArea) : null,
      areaUnit: l.requirement?.areaUnit || "sq.ft",
      areaType: l.requirement?.areaType || null,
      isConfirmed: Boolean(l.requirement?.isConfirmed),
      confirmedAt: l.requirement?.confirmedAt ? l.requirement.confirmedAt.toISOString() : null,
    },
    currentDisposition: l.callLogs?.[0]?.leadDisposition?.replace(/_/g, " ") || "Not Called",
    callHistory:
      l.callLogs?.map((c) => ({
        id: c.id,
        calledAt: formatIndianDateTime(c.calledAt) || "Recently",
        callerName: c.caller?.name || "Telecaller",
        disposition: c.leadDisposition ? c.leadDisposition.replace(/_/g, " ") : "Called",
        notes: c.notes || "",
        callbackDate: c.callbackScheduledAt
          ? formatIndianDateTime(c.callbackScheduledAt)
          : undefined,
      })) || [],
    topMatches: [],
    siteVisitHistory: [],
    createdAt: l.createdAt ? l.createdAt.toISOString() : undefined,
    updatedAt: l.updatedAt ? l.updatedAt.toISOString() : undefined,
  };
}

export interface SiteVisitKeyHolderItem {
  id: string;
  name: string;
  mobile: string;
  persona: string;
  notes?: string | null;
}

export interface SiteVisitMediaItem {
  id: string;
  url: string;
  caption?: string | null;
  displayOrder?: number;
}

export interface SiteVisitPropertyItem {
  id: string;
  societyName?: string | null;
  localityName?: string | null;
  city?: string | null;
  bedroomCount?: number | null;
  flatNumber?: string | null;
  ownerName: string;
  ownerMobile: string;
  preference?: string | null;
  propertyType?: string | null;
  furnishingStatus?: string | null;
  area?: Prisma.Decimal | number | null;
  areaType?: string | null;
  price?: Prisma.Decimal | number | null;
  amenities?: string[];
  keyHolders?: SiteVisitKeyHolderItem[];
  media?: SiteVisitMediaItem[];
}

export type FullPrismaSiteVisit = PrismaSiteVisit & {
  lead: {
    id: string;
    name: string;
    primaryPhone: string;
    alternatePhone?: string | null;
    email?: string | null;
  };
  assignedSalesAgent?: { id: string; name: string; email: string } | null;
  telecallerConfirmedByUser?: { id: string; name: string; role?: string } | null;
  items: (PrismaSiteVisitItem & {
    property: SiteVisitPropertyItem;
    reportedByUser?: { id: string; name: string; role?: string } | null;
    enteredByUser?: { id: string; name: string; role?: string } | null;
  })[];
  scheduleHistories?: (PrismaSiteVisitScheduleHistory & {
    recordedByUser?: { id: string; name: string } | null;
  })[];
  accessLinks?: Array<{
    id: string;
    salesAgentId: string;
    expiresAt: Date;
    accessedAt?: Date | null;
    isRevoked: boolean;
    createdAt: Date;
  }>;
};

export function mapPrismaSiteVisitToView(v: FullPrismaSiteVisit): SiteVisit {
  return {
    id: v.id,
    buyerId: v.lead.id,
    buyerName: v.lead.name,
    buyerPhone: v.lead.primaryPhone,
    buyerAlternatePhone: v.lead.alternatePhone || undefined,
    buyerEmail: v.lead.email || undefined,
    assignedSalesAgent: v.assignedSalesAgent?.name || "Unassigned",
    assignedSalesAgentId: v.assignedSalesAgentId,
    notes: v.notes || undefined,
    telecallerName: "Telecaller",
    scheduledDate: new Date(v.scheduledDate).toLocaleDateString("en-IN", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }),
    timeSlot: new Date(v.scheduledDate).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    }),
    status:
      v.status === "CONFIRMED"
        ? "Confirmed"
        : v.status === "COMPLETED"
        ? "Completed"
        : v.status === "CANCELLED"
        ? "Cancelled"
        : v.status === "RESCHEDULED"
        ? "Rescheduled"
        : "Tentative - Awaiting Owner",
    telecallerConfirmedAt: v.telecallerConfirmedAt
      ? new Date(v.telecallerConfirmedAt).toLocaleDateString("en-IN")
      : undefined,
    telecallerConfirmedBy: v.telecallerConfirmedByUser?.name || undefined,
    cancellationReason: v.cancellationReason || undefined,
    activeLink: (() => {
      const links = v.accessLinks || [];
      const active = links.find((l) => !l.isRevoked && new Date(l.expiresAt) > new Date());
      const target = active || links[0];
      if (!target) return undefined;
      return {
        id: target.id,
        expiresAt: new Date(target.expiresAt).toISOString(),
        isRevoked: target.isRevoked,
        accessedAt: target.accessedAt ? new Date(target.accessedAt).toISOString() : undefined,
      };
    })(),
    items: v.items.map((item) => {
      const kh =
        item.property.keyHolders && item.property.keyHolders.length > 0
          ? item.property.keyHolders[0]
          : null;
      const personaMap: Record<string, KeyHolder["persona"]> = {
        GUARD: "Guard",
        MAINTENANCE_OFFICE: "Maintenance Office",
        NEIGHBOUR: "Neighbour",
        OWNER: "Owner",
        OTHER: "Other",
      };
      const primaryKeyHolder: KeyHolder = kh
        ? {
            name: kh.name,
            mobile: kh.mobile,
            persona: personaMap[kh.persona] || "Other",
            notes: kh.notes || undefined,
          }
        : {
            name: item.property.ownerName,
            mobile: item.property.ownerMobile,
            persona: "Owner",
          };

      return {
        id: item.id,
        propertyId: item.property.id,
        propertyTitle: item.property.bedroomCount && item.property.societyName
          ? `${item.property.bedroomCount} BHK ${item.property.societyName}`
          : item.property.societyName || "Property Intake",
        locality: item.property.localityName || "—",
        city: item.property.city || "—",
        flatNumber: item.property.flatNumber || "—",
        ownerName: item.property.ownerName,
        ownerMobile: item.property.ownerMobile,
        keyHolder: primaryKeyHolder,
        keyHolders:
          item.property.keyHolders?.map((k: SiteVisitKeyHolderItem) => ({
            id: k.id,
            name: k.name,
            mobile: k.mobile,
            persona: personaMap[k.persona] || "Other",
            notes: k.notes || undefined,
          })) || [],
        photos:
          item.property.media?.map((m: SiteVisitMediaItem) => ({
            id: m.id,
            url: m.url,
            caption: m.caption || undefined,
            displayOrder: m.displayOrder ?? 0,
          })) || [],
        price: item.property.price ? Number(item.property.price) : undefined,
        priceFormatted: item.property.price
          ? `₹${Number(item.property.price).toLocaleString("en-IN")}`
          : undefined,
        area: item.property.area ? Number(item.property.area) : undefined,
        areaType: item.property.areaType || undefined,
        propertyType: item.property.propertyType || undefined,
        furnishingStatus: item.property.furnishingStatus || undefined,
        status:
          item.status === "VISIT_DONE"
            ? "Visit Done"
            : item.status === "VISIT_NOT_DONE"
            ? "Visit Not Done"
            : "Pending",
        reportedBy: item.reportedByUser?.name || undefined,
        enteredBy: item.enteredByUser?.name || "Agent",
        entryChannel:
          item.entryChannel === "FIELD_AGENT_DIRECT"
            ? "Field Agent Direct"
            : "Telecaller on Behalf",
        reportedAt: item.reportedOutcomeAt
          ? new Date(item.reportedOutcomeAt).toLocaleDateString("en-IN")
          : undefined,
        agentNotes: item.agentTextNotes || undefined,
        hasVoiceNote: !!item.voiceNoteUrl,
        voiceNoteDuration: item.voiceNoteDurationSeconds
          ? `${Math.floor(item.voiceNoteDurationSeconds / 60)}:${
              item.voiceNoteDurationSeconds % 60
            } min`
          : undefined,
        buyerFeedback: item.buyerFeedback || undefined,
        buyerInterest:
          item.buyerInterestLevel === "HIGH"
            ? "High"
            : item.buyerInterestLevel === "MEDIUM"
            ? "Medium"
            : item.buyerInterestLevel === "LOW"
            ? "Low"
            : item.buyerInterestLevel === "NOT_INTERESTED"
            ? "Not Interested"
            : undefined,
      };
    }),
    scheduleHistory:
      v.scheduleHistories?.map((h) => ({
        changedAt: new Date(h.createdAt).toLocaleDateString("en-IN"),
        changeType: h.changeType,
        previousTime: new Date(h.previousScheduledAt).toLocaleDateString("en-IN"),
        newTime: h.newScheduledAt
          ? new Date(h.newScheduledAt).toLocaleDateString("en-IN")
          : "-",
        reason: h.reason,
        recordedBy: h.recordedByUser?.name || "User",
      })) || [],
  };
}

/**
 * Server-side sanitizer for buyer-facing views (PRD §7.2 / PRD §8.2).
 * STRICT PRIVACY BOUNDARY:
 * Strips flatNumber, ownerName, ownerMobile, and keyHolders entirely.
 * Never leaks private owner/address data into buyer-facing payloads.
 */
export function serializeBuyerSafeItinerary(v: FullPrismaSiteVisit) {
  return {
    id: v.id,
    buyerName: v.lead.name,
    scheduledDate: new Date(v.scheduledDate).toLocaleDateString("en-IN", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }),
    timeSlot: new Date(v.scheduledDate).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    }),
    status:
      v.status === "CONFIRMED"
        ? "Confirmed"
        : v.status === "COMPLETED"
        ? "Completed"
        : v.status === "CANCELLED"
        ? "Cancelled"
        : "Tentative",
    properties: v.items.map((item) => ({
      id: item.property.id,
      stopOrder: item.visitOrder,
      societyName: item.property.societyName,
      locality: item.property.localityName,
      city: item.property.city,
      bedroomCount: item.property.bedroomCount,
      propertyType: item.property.propertyType || "Residential",
      furnishingStatus: item.property.furnishingStatus || "Unfurnished",
      area: item.property.area ? Number(item.property.area) : undefined,
      areaType: item.property.areaType || "sq.ft",
      priceFormatted: item.property.price
        ? `₹${Number(item.property.price).toLocaleString("en-IN")}`
        : undefined,
      amenities: item.property.amenities || [],
      photos:
        item.property.media?.map((m: SiteVisitMediaItem) => ({
          id: m.id,
          url: m.url,
          caption: m.caption || undefined,
        })) || [],
      // Explicitly NO flatNumber, NO ownerName, NO ownerMobile, NO keyHolders
    })),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapPrismaVerificationToView(v: any): PropertyVerificationView {
  const p = v.property;
  const keyHolderData = p?.keyHolders && p.keyHolders.length > 0 ? p.keyHolders[0] : null;
  const priceNum = p ? Number(p.price) : 0;

  return {
    id: v.id,
    propertyId: v.propertyId,
    societyName: p?.societyName || "Unknown Society",
    flatNumber: p?.flatNumber || "-",
    locality: p?.localityName || "-",
    city: p?.city || "-",
    preference: p?.preference === "SALE" ? "Sale" : "Rent",
    propertyType:
      p?.propertyType === "INDEPENDENT_HOUSE"
        ? "Independent House"
        : p?.propertyType === "BUILDER_FLOOR"
        ? "Builder Floor"
        : p?.propertyType === "APARTMENT"
        ? "Apartment"
        : p?.propertyType === "VILLA"
        ? "Villa"
        : "Plot",
    bedroomCount: p?.bedroomCount ?? 0,
    bathroomCount: p?.bathroomCount ?? 0,
    priceFormatted: formatIndianCurrency(priceNum, p?.preference === "RENT"),
    ownerName: p?.ownerName || "-",
    ownerMobile: p?.ownerMobile || "-",
    keyHolderName: keyHolderData?.name,
    keyHolderMobile: keyHolderData?.mobile,
    keyHolderPersona: keyHolderData?.persona,
    verifierId: v.verifierId,
    verifierName: v.verifier?.name || "Field Verifier",
    verifierPhone: v.verifier?.phone,
    assignedByUserName: v.assignedByUser?.name || null,
    status: v.status,
    startedAt: v.startedAt ? new Date(v.startedAt).toISOString() : null,
    submittedAt: v.submittedAt ? new Date(v.submittedAt).toISOString() : null,
    reviewedAt: v.reviewedAt ? new Date(v.reviewedAt).toISOString() : null,
    reviewedByUserName: v.reviewedByUser?.name || null,
    reviewNotes: v.reviewNotes || null,
    physicalMatch: v.physicalMatch,
    occupancyState: v.occupancyState,
    actualBedrooms: v.actualBedrooms,
    actualBathrooms: v.actualBathrooms,
    propertyCondition: v.propertyCondition,
    amenitiesConfirmed: v.amenitiesConfirmed || [],
    keyHolderConfirmed: v.keyHolderConfirmed,
    discrepancies: v.discrepancies,
    verifierRemarks: v.verifierRemarks,
    unableToVerifyReason: v.unableToVerifyReason,
    unableToVerifyNotes: v.unableToVerifyNotes,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    media: (v.media || []).map((m: any) => ({
      id: m.id,
      type: m.mediaType,
      url: m.url,
      caption: m.caption || "",
      displayOrder: m.displayOrder,
      uploadedByName: m.uploadedBy?.name,
      createdAt: m.createdAt ? new Date(m.createdAt).toISOString() : undefined,
    })),
    createdAt: v.createdAt ? new Date(v.createdAt).toISOString() : new Date().toISOString(),
  };
}

export type FullPrismaLeadChangeLog = PrismaLeadChangeLog & {
  changedByUser?: Pick<PrismaUser, "id" | "name" | "email" | "role"> | null;
};

export function mapPrismaLeadChangeLogToView(
  log: FullPrismaLeadChangeLog
): LeadChangeLogItem {
  let actorName = "System";
  if (log.changeSource === "SYSTEM") {
    actorName = "Automated System";
  } else if (log.changedByUser?.name) {
    actorName = log.changedByUser.name;
  } else if (log.changedByUserId) {
    actorName = "Former User";
  }

  const d = new Date(log.changedAt);
  const formattedDate = !isNaN(d.getTime())
    ? d.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
    : "Recently";

  return {
    id: log.id,
    leadId: log.leadId,
    fieldName: log.fieldName,
    previousValue: log.previousValue,
    newValue: log.newValue,
    changedByUserId: log.changedByUserId,
    actorName,
    changeSource: log.changeSource as "USER" | "SYSTEM" | "API",
    changedAt: formattedDate,
  };
}

