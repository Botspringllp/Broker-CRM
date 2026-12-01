"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { Toast } from "@/components/ui/Toast";
import { Property } from "@/types/crm";
import {
  downloadImportTemplateAction,
  previewBulkPropertyUploadAction,
  confirmBulkPropertyUploadAction,
} from "./actions";
import type { BulkImportPreview, BulkImportResult } from "@/server/dal/bulk-import";

function downloadBase64File(base64: string, filename: string, mimeType: string) {
  const byteCharacters = atob(base64);
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  const byteArray = new Uint8Array(byteNumbers);
  const blob = new Blob([byteArray], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export interface EligibleTelecallerItem {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  isActive: boolean;
}

interface SupplyValidationClientProps {
  initialProperties: Property[];
  currentUserRole?: string;
  canAssignTelecaller?: boolean;
  canAssignFieldVerifier?: boolean;
  canUploadMedia?: boolean;
  initialTelecallers?: EligibleTelecallerItem[];
}

export function SupplyValidationClient({
  initialProperties,
  currentUserRole,
  canAssignTelecaller = false,
}: SupplyValidationClientProps) {
  const router = useRouter();
  const [properties, setProperties] = useState<Property[]>(initialProperties);
  const [prevInitialProperties, setPrevInitialProperties] = useState(initialProperties);

  // Sync state if initialProperties changes via server re-render
  if (prevInitialProperties !== initialProperties) {
    setPrevInitialProperties(initialProperties);
    setProperties(initialProperties);
  }

  // Automatic refresh when returning to this tab/window
  useEffect(() => {
    const onFocus = () => {
      router.refresh();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    };

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [router]);

  const [searchTerm, setSearchTerm] = useState("");
  const [validationFilter, setValidationFilter] = useState("All");
  const [availabilityFilter, setAvailabilityFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [preferenceFilter, setPreferenceFilter] = useState("All");
  const [bhkFilter, setBhkFilter] = useState("All");
  const [assignmentFilter, setAssignmentFilter] = useState("All");

  // Bulk Upload Modal & State
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkStep, setBulkStep] = useState<"SELECT" | "PREVIEW" | "IMPORTING" | "SUMMARY">("SELECT");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [bulkPreview, setBulkPreview] = useState<BulkImportPreview | null>(null);
  const [overrideDuplicates, setOverrideDuplicates] = useState(false);
  const [bulkResult, setBulkResult] = useState<BulkImportResult | null>(null);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Filtered Properties
  const filteredProperties = useMemo(() => {
    return properties.filter((prop) => {
      // Search
      const searchMatch =
        (prop.societyName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (prop.locality || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (prop.ownerName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (prop.city || "").toLowerCase().includes(searchTerm.toLowerCase());

      if (!searchMatch) return false;

      // Validation Filter
      if (validationFilter !== "All" && prop.validationStatus !== validationFilter) {
        return false;
      }

      // Availability Filter
      if (availabilityFilter !== "All" && prop.availabilityStatus !== availabilityFilter) {
        return false;
      }

      // Type Filter
      if (typeFilter !== "All" && prop.propertyType !== typeFilter) {
        return false;
      }

      // Preference
      if (preferenceFilter !== "All" && prop.preference !== preferenceFilter) {
        return false;
      }

      // BHK
      if (bhkFilter !== "All") {
        if (bhkFilter === "4+" && (prop.bedroomCount ?? 0) < 4) return false;
        if (bhkFilter !== "4+" && (prop.bedroomCount ?? "").toString() !== bhkFilter) return false;
      }

      // Assignment Filter
      if (assignmentFilter === "Assigned" && !prop.currentAssignment) return false;
      if (assignmentFilter === "Unassigned" && prop.currentAssignment) return false;

      return true;
    });
  }, [
    properties,
    searchTerm,
    validationFilter,
    availabilityFilter,
    typeFilter,
    preferenceFilter,
    bhkFilter,
    assignmentFilter,
  ]);

  // Bulk Upload Handlers
  const handleOpenBulkModal = () => {
    setBulkStep("SELECT");
    setSelectedFile(null);
    setIsAnalyzing(false);
    setBulkError(null);
    setBulkPreview(null);
    setOverrideDuplicates(false);
    setBulkResult(null);
    setIsBulkModalOpen(true);
  };

  const handleDownloadTemplate = async (format: "csv" | "xlsx") => {
    setIsDownloadingTemplate(true);
    setBulkError(null);
    try {
      const res = await downloadImportTemplateAction(format);
      if (!res.success || !res.base64) {
        setBulkError(res.error || "Failed to download template.");
        return;
      }
      downloadBase64File(res.base64, res.filename, res.mimeType);
      setToastMessage(`Template downloaded (${format.toUpperCase()}).`);
    } catch (err) {
      setBulkError(err instanceof Error ? err.message : "Failed to download template.");
    } finally {
      setIsDownloadingTemplate(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
      setBulkError(null);
    }
  };

  const handleAnalyzeFile = async () => {
    if (!selectedFile) {
      setBulkError("Please choose a CSV or Excel file to analyze.");
      return;
    }

    setIsAnalyzing(true);
    setBulkError(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      const res = await previewBulkPropertyUploadAction(formData);

      if (!res.success || !res.preview) {
        setBulkError(res.error || "Failed to analyze file.");
        return;
      }

      if (res.preview.hasHeadersError) {
        setBulkError(res.preview.headersErrorMessage || "Missing required headers.");
        return;
      }

      setBulkPreview(res.preview);
      setBulkStep("PREVIEW");
    } catch (err) {
      setBulkError(err instanceof Error ? err.message : "Failed to parse file.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!bulkPreview) return;

    setBulkStep("IMPORTING");
    setBulkError(null);

    try {
      const res = await confirmBulkPropertyUploadAction({
        rows: bulkPreview.rows,
        overrideDuplicates,
      });

      if (!res.success || !res.result) {
        setBulkError(res.error || "Failed to import properties.");
        setBulkStep("PREVIEW");
        return;
      }

      setBulkResult(res.result);
      setBulkStep("SUMMARY");
      setToastMessage(`Bulk import complete: ${res.result.importedCount} properties imported.`);
      router.refresh();
    } catch (err) {
      setBulkError(err instanceof Error ? err.message : "Import failed.");
      setBulkStep("PREVIEW");
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-crm-border">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold tracking-tight text-crm-text">
                {currentUserRole === "TELECALLER"
                  ? "My Assigned Calling Queue"
                  : "Supply Validation Queue"}
              </h2>
              <span className="px-2 py-0.5 rounded text-xs font-semibold bg-stone-100 text-crm-muted border border-crm-border">
                {filteredProperties.length} Properties
              </span>
              {currentUserRole === "TELECALLER" && (
                <span className="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                  Assigned to You
                </span>
              )}
            </div>
            <p className="text-xs text-crm-muted mt-1">
              {currentUserRole === "TELECALLER"
                ? "Properties actively assigned to you for owner verification and call disposition logging (PRD §4.3)."
                : "Verify property details, establish owner mandate willingness, and manage calling dispositions (PRD §4)."}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {canAssignTelecaller && (
              <button
                type="button"
                onClick={handleOpenBulkModal}
                className="px-3 py-1.5 text-xs font-medium rounded border border-crm-border bg-crm-surface text-crm-text hover:bg-stone-50 shadow-2xs cursor-pointer"
              >
                📥 Upload CSV / Excel
              </button>
            )}
            <Link
              href="/supply/new"
              className="px-3 py-1.5 text-xs font-semibold rounded bg-crm-primary text-white hover:bg-crm-primary-hover shadow-2xs cursor-pointer inline-flex items-center gap-1"
            >
              + Post Property
            </Link>
          </div>
        </div>

        {/* Filter Controls Bar */}
        <div className="p-4 rounded-lg bg-crm-surface border border-crm-border shadow-2xs space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {/* Search Input */}
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-crm-muted mb-1">
                Search Society, Locality, Owner
              </label>
              <input
                type="text"
                placeholder="e.g. DLF, Sobha, Golf Course..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded border border-crm-border bg-stone-50/50 focus:bg-white focus:outline-hidden focus:border-crm-primary"
              />
            </div>

            {/* Validation Status Filter */}
            <div>
              <label className="block text-[11px] font-semibold text-crm-muted mb-1">
                Validation Status
              </label>
              <select
                value={validationFilter}
                onChange={(e) => setValidationFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded border border-crm-border bg-stone-50/50 focus:bg-white focus:outline-hidden"
              >
                <option value="All">All Validation Statuses</option>
                <option value="Not Validated">Not Validated</option>
                <option value="In Validation">In Validation</option>
                <option value="Validated">Validated</option>
                <option value="Mandate Declined">Mandate Declined</option>
              </select>
            </div>

            {/* Availability Status Filter */}
            <div>
              <label className="block text-[11px] font-semibold text-crm-muted mb-1">
                Availability
              </label>
              <select
                value={availabilityFilter}
                onChange={(e) => setAvailabilityFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded border border-crm-border bg-stone-50/50 focus:bg-white focus:outline-hidden"
              >
                <option value="All">All Availabilities</option>
                <option value="Available">Available</option>
                <option value="Temporarily Unavailable">Temp. Unavailable</option>
                <option value="Sold">Sold</option>
                <option value="Rented">Rented</option>
              </select>
            </div>

            {/* Preference (Sale / Rent) */}
            <div>
              <label className="block text-[11px] font-semibold text-crm-muted mb-1">
                Preference
              </label>
              <select
                value={preferenceFilter}
                onChange={(e) => setPreferenceFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded border border-crm-border bg-stone-50/50 focus:bg-white focus:outline-hidden"
              >
                <option value="All">Sale & Rent</option>
                <option value="Sale">Sale Only</option>
                <option value="Rent">Rent Only</option>
              </select>
            </div>

            {/* Property Type Filter */}
            <div>
              <label className="block text-[11px] font-semibold text-crm-muted mb-1">
                Property Type
              </label>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded border border-crm-border bg-stone-50/50 focus:bg-white focus:outline-hidden"
              >
                <option value="All">All Types</option>
                <option value="Apartment">Apartment</option>
                <option value="Independent House">House</option>
                <option value="Villa">Villa</option>
                <option value="Builder Floor">Builder Floor</option>
              </select>
            </div>

            {/* BHK Filter */}
            <div>
              <label className="block text-[11px] font-semibold text-crm-muted mb-1">
                Bedrooms (BHK)
              </label>
              <select
                value={bhkFilter}
                onChange={(e) => setBhkFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded border border-crm-border bg-stone-50/50 focus:bg-white focus:outline-hidden"
              >
                <option value="All">Any BHK</option>
                <option value="2">2 BHK</option>
                <option value="3">3 BHK</option>
                <option value="4+">4+ BHK</option>
              </select>
            </div>

            {/* Assignment Filter */}
            {currentUserRole !== "TELECALLER" ? (
              <div>
                <label className="block text-[11px] font-semibold text-crm-muted mb-1">
                  Assignment
                </label>
                <select
                  value={assignmentFilter}
                  onChange={(e) => setAssignmentFilter(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-crm-border bg-stone-50/50 focus:bg-white focus:outline-hidden"
                >
                  <option value="All">All Assignments</option>
                  <option value="Assigned">Assigned Only</option>
                  <option value="Unassigned">Unassigned Only</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-[11px] font-semibold text-crm-muted mb-1">
                  Assigned Scope
                </label>
                <div className="w-full px-2.5 py-1.5 text-xs rounded border border-emerald-200 bg-emerald-50/60 text-emerald-800 font-semibold flex items-center gap-1">
                  <span>✓ My Calling Queue</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Main Content Layout: Full Width Table */}
        <div className="rounded-lg bg-crm-surface border border-crm-border shadow-2xs overflow-hidden w-full">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-50 border-b border-crm-border text-crm-muted uppercase tracking-wider font-semibold text-[10px]">
                <tr>
                  <th className="px-4 py-3">Property & Society</th>
                  <th className="px-3 py-3">Type & Area</th>
                  <th className="px-3 py-3">Price / Rent</th>
                  <th className="px-3 py-3">Owner Contact</th>
                  <th className="px-3 py-3">Validation Status</th>
                  <th className="px-3 py-3">Assigned Telecaller</th>
                  <th className="px-3 py-3">Calling Disposition</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-crm-border">
                {properties.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-crm-muted">
                      <div className="max-w-sm mx-auto space-y-1">
                        {currentUserRole === "TELECALLER" ? (
                          <>
                            <p className="font-semibold text-crm-text text-sm">No Assigned Properties in Queue</p>
                            <p className="text-xs text-crm-muted">
                              You do not currently have any properties assigned for validation calling. When a manager assigns properties to you, they will appear here in your calling queue.
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="font-semibold text-crm-text text-sm">No properties added yet</p>
                            <p className="text-xs text-crm-muted">
                              Use &quot;+ Post Property&quot; or &quot;Upload CSV / Excel&quot; to add resale and rental inventory.
                            </p>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : filteredProperties.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-crm-muted">
                      No properties found matching current filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredProperties.map((prop) => (
                    <tr
                      key={prop.id}
                      className="hover:bg-stone-50/70 transition-colors"
                    >
                      {/* Property & Society */}
                      <td className="px-4 py-3">
                        <div className="font-bold text-crm-text">
                          <Link
                            href={`/supply/${prop.id}`}
                            className="hover:text-crm-primary hover:underline"
                          >
                            {prop.societyName || "Property Intake"}
                          </Link>
                        </div>
                        <div className="text-[11px] text-crm-muted">
                          Unit #{prop.flatNumber || "—"} • {prop.locality || "—"}, {prop.city || "—"}
                        </div>
                      </td>

                      {/* Specs */}
                      <td className="px-3 py-3 text-crm-muted">
                        <div>{prop.bedroomCount ? `${prop.bedroomCount} BHK ` : ""}{prop.propertyType || "Property"}</div>
                        <div className="text-[11px]">
                          {prop.area ? `${prop.area.toLocaleString()} sq.ft (${prop.areaType || "sq.ft"})` : "—"}
                        </div>
                      </td>

                      {/* Price */}
                      <td className="px-3 py-3 font-semibold text-crm-text">
                        <div>{prop.priceFormatted}</div>
                        {prop.preference && <StatusBadge status={prop.preference} />}
                      </td>

                      {/* Owner Contact */}
                      <td className="px-3 py-3">
                        <div className="text-crm-text font-medium">{prop.ownerName}</div>
                        <div className="text-[11px] text-crm-muted">{prop.ownerMobile}</div>
                      </td>

                      {/* Validation & Availability */}
                      <td className="px-3 py-3 space-y-1">
                        <div><StatusBadge status={prop.validationStatus} /></div>
                        <div><StatusBadge status={prop.availabilityStatus} /></div>
                      </td>

                      {/* Assigned Telecaller */}
                      <td className="px-3 py-3">
                        {prop.currentAssignment ? (
                          <div>
                            <div className="font-medium text-crm-text flex items-center gap-1">
                              <span>👤 {currentUserRole === "TELECALLER" ? "Assigned to You" : prop.currentAssignment.assignedUserName}</span>
                            </div>
                            <div className="text-[10px] text-crm-muted flex items-center gap-1 mt-0.5">
                              <span className="px-1.5 py-0.2 bg-teal-50 text-teal-800 rounded border border-teal-200">
                                {prop.currentAssignment.assignmentMethod}
                              </span>
                              <span className="truncate max-w-[90px]">{prop.currentAssignment.assignedAt}</span>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                              ⚠️ Unassigned
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Calling Disposition */}
                      <td className="px-3 py-3">
                        <StatusBadge status={prop.currentDisposition} />
                      </td>

                      {/* Action - Simplified to View and Edit Only */}
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        <Link
                          href={`/supply/${prop.id}`}
                          className="px-2.5 py-1 text-xs font-semibold rounded bg-white text-crm-text hover:bg-stone-100 border border-crm-border shadow-2xs inline-block transition-colors"
                          title="View full property profile and operations"
                        >
                          View
                        </Link>
                        <Link
                          href={`/supply/${prop.id}/edit`}
                          className="px-2.5 py-1 text-xs font-semibold rounded bg-stone-100 text-crm-text hover:bg-stone-200 border border-stone-300 shadow-2xs inline-block transition-colors"
                          title="Edit property details"
                        >
                          Edit
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Bulk Property Upload Modal */}
      <Modal
        isOpen={isBulkModalOpen}
        onClose={() => {
          if (bulkStep !== "IMPORTING") {
            setIsBulkModalOpen(false);
            setBulkStep("SELECT");
            setSelectedFile(null);
            setBulkPreview(null);
            setBulkResult(null);
            setBulkError(null);
          }
        }}
        title="Bulk Property Upload (CSV / Excel)"
        subtitle="Import multiple residential properties into the Supply Validation calling queue at once."
      >
        <div className="space-y-4 text-xs">
          {bulkError && (
            <div className="p-3 text-xs rounded bg-red-50 border border-red-200 text-red-700 font-medium whitespace-pre-line">
              {bulkError}
            </div>
          )}

          {/* Step 1: SELECT */}
          {bulkStep === "SELECT" && (
            <div className="space-y-4">
              <div className="p-3 rounded-lg bg-stone-50 border border-crm-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-crm-text">Download Official PRD Template</div>
                  <div className="text-[11px] text-crm-muted">
                    Pre-formatted with all 20 required and optional columns and sample data.
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isDownloadingTemplate}
                    onClick={() => handleDownloadTemplate("csv")}
                    className="px-2.5 py-1.5 rounded border border-crm-border bg-white text-crm-text hover:border-crm-primary font-medium shadow-2xs disabled:opacity-50"
                  >
                    CSV Template
                  </button>
                  <button
                    type="button"
                    disabled={isDownloadingTemplate}
                    onClick={() => handleDownloadTemplate("xlsx")}
                    className="px-2.5 py-1.5 rounded bg-crm-primary text-white hover:bg-crm-primary-hover font-medium shadow-2xs disabled:opacity-50"
                  >
                    Excel (.xlsx) Template
                  </button>
                </div>
              </div>

              <div className="border-2 border-dashed border-crm-border hover:border-crm-primary rounded-lg p-6 text-center space-y-2 bg-white transition-colors">
                <svg className="w-8 h-8 text-crm-muted mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                </svg>
                <div className="font-semibold text-crm-text">
                  Choose a CSV or Excel file to upload
                </div>
                <div className="text-[11px] text-crm-muted">
                  Supports .csv, .xlsx, and .xls (Max 5 MB, up to 500 rows per batch)
                </div>
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
                  onChange={handleFileChange}
                  className="block mx-auto text-xs text-crm-muted file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-crm-primary file:text-white hover:file:bg-crm-primary-hover cursor-pointer"
                />
                {selectedFile && (
                  <div className="pt-2 text-xs font-semibold text-crm-primary">
                    Selected: {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                  </div>
                )}
              </div>

              <div className="p-2.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[11px] leading-relaxed">
                ℹ️ <strong>Active Supply Pool Protection:</strong> Imported properties are automatically created with status <em>Not Validated</em> and unassigned. They will NOT appear in the Active Supply Pool or lead matching until owner willingness is confirmed by a telecaller.
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-crm-border">
                <button
                  type="button"
                  onClick={() => setIsBulkModalOpen(false)}
                  className="px-3 py-1.5 rounded border border-crm-border text-crm-muted hover:text-crm-text"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!selectedFile || isAnalyzing}
                  onClick={handleAnalyzeFile}
                  className="px-4 py-1.5 rounded bg-crm-primary text-white font-semibold hover:bg-crm-primary-hover shadow-2xs disabled:opacity-50"
                >
                  {isAnalyzing ? "Analyzing File..." : "Analyze & Preview Rows →"}
                </button>
              </div>
            </div>
          )}

          {/* Step 2: PREVIEW */}
          {bulkStep === "PREVIEW" && bulkPreview && (
            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-2">
                <div className="p-2.5 rounded border border-crm-border bg-stone-50 text-center">
                  <div className="text-[10px] uppercase font-bold text-crm-muted">Total Rows</div>
                  <div className="text-base font-bold text-crm-text mt-0.5">{bulkPreview.totalRows}</div>
                </div>
                <div className="p-2.5 rounded border border-emerald-200 bg-emerald-50 text-center">
                  <div className="text-[10px] uppercase font-bold text-emerald-800">Valid</div>
                  <div className="text-base font-bold text-emerald-700 mt-0.5">{bulkPreview.validCount}</div>
                </div>
                <div className="p-2.5 rounded border border-red-200 bg-red-50 text-center">
                  <div className="text-[10px] uppercase font-bold text-red-800">Errors</div>
                  <div className="text-base font-bold text-red-700 mt-0.5">{bulkPreview.errorCount}</div>
                </div>
                <div className="p-2.5 rounded border border-amber-200 bg-amber-50 text-center">
                  <div className="text-[10px] uppercase font-bold text-amber-800">Duplicates</div>
                  <div className="text-base font-bold text-amber-700 mt-0.5">{bulkPreview.duplicateCount}</div>
                </div>
              </div>

              {bulkPreview.duplicateCount > 0 && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 space-y-2">
                  <div className="font-semibold text-amber-900 text-xs">
                    ⚠️ Potential Duplicate Properties Detected ({bulkPreview.duplicateCount})
                  </div>
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    Some rows match properties that already exist in this brokerage or appear multiple times in this file. By default, duplicate rows will be skipped during import.
                  </p>
                  <label className="flex items-center gap-2 pt-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={overrideDuplicates}
                      onChange={(e) => setOverrideDuplicates(e.target.checked)}
                      className="rounded border-amber-400 text-crm-primary focus:ring-crm-primary"
                    />
                    <span className="text-xs font-semibold text-amber-900">
                      Import duplicate rows anyway (Override warnings)
                    </span>
                  </label>
                </div>
              )}

              <div className="border border-crm-border rounded-lg overflow-hidden">
                <div className="max-h-60 overflow-y-auto">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead className="bg-stone-50 border-b border-crm-border sticky top-0">
                      <tr>
                        <th className="py-2 px-2.5 font-bold text-crm-muted">Row</th>
                        <th className="py-2 px-2.5 font-bold text-crm-muted">Society & Flat</th>
                        <th className="py-2 px-2.5 font-bold text-crm-muted">BHK / Type</th>
                        <th className="py-2 px-2.5 font-bold text-crm-muted">Price</th>
                        <th className="py-2 px-2.5 font-bold text-crm-muted">Owner</th>
                        <th className="py-2 px-2.5 font-bold text-crm-muted">Status / Validation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-crm-border bg-white">
                      {bulkPreview.rows.map((row) => (
                        <tr
                          key={row.rowNumber}
                          className={
                            !row.isValid
                              ? "bg-red-50/50"
                              : row.isDuplicate
                              ? "bg-amber-50/40"
                              : "hover:bg-stone-50"
                          }
                        >
                          <td className="py-2 px-2.5 font-mono text-crm-muted">{row.rowNumber}</td>
                          <td className="py-2 px-2.5">
                            <span className="font-semibold text-crm-text">
                              {row.flatNumber || "—"}, {row.societyName || "—"}
                            </span>
                            <div className="text-[10px] text-crm-muted">
                              {row.localityName}, {row.city}
                            </div>
                          </td>
                          <td className="py-2 px-2.5">
                            {row.bedroomCount} BHK {row.propertyType}
                            <div className="text-[10px] text-crm-muted">{row.preference}</div>
                          </td>
                          <td className="py-2 px-2.5 font-mono">
                            ₹{row.price ? row.price.toLocaleString("en-IN") : "0"}
                          </td>
                          <td className="py-2 px-2.5">
                            <div>{row.ownerName || "—"}</div>
                            <div className="font-mono text-[10px] text-crm-muted">{row.ownerMobile}</div>
                          </td>
                          <td className="py-2 px-2.5">
                            {!row.isValid ? (
                              <div className="text-red-700 font-semibold">
                                ✕ Invalid
                                <div className="text-[10px] text-red-600 font-normal">
                                  {row.errors.slice(0, 2).join("; ")}
                                </div>
                              </div>
                            ) : row.isDuplicate ? (
                              <div className="text-amber-700 font-semibold">
                                ⚠️ Duplicate
                                <div className="text-[10px] text-amber-600 font-normal">
                                  {row.duplicateWarning}
                                </div>
                              </div>
                            ) : (
                              <span className="text-emerald-700 font-semibold">✓ Ready to Import</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between border-t border-crm-border">
                <button
                  type="button"
                  onClick={() => setBulkStep("SELECT")}
                  className="px-3 py-1.5 rounded border border-crm-border text-crm-muted hover:text-crm-text"
                >
                  ← Choose Different File
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsBulkModalOpen(false)}
                    className="px-3 py-1.5 rounded border border-crm-border text-crm-muted hover:text-crm-text"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={
                      bulkPreview.validCount === 0 ||
                      (!overrideDuplicates && bulkPreview.validCount === bulkPreview.duplicateCount)
                    }
                    onClick={handleConfirmImport}
                    className="px-4 py-1.5 rounded bg-crm-primary text-white font-semibold hover:bg-crm-primary-hover shadow-2xs disabled:opacity-50"
                  >
                    Confirm & Import Valid Properties
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: IMPORTING */}
          {bulkStep === "IMPORTING" && (
            <div className="py-12 text-center space-y-3">
              <div className="w-8 h-8 border-3 border-crm-primary border-t-transparent rounded-full animate-spin mx-auto" />
              <div className="font-semibold text-crm-text text-sm">
                Importing properties into database transaction...
              </div>
              <div className="text-crm-muted text-xs">
                Saving verified records, initializing key-holders, and placing properties in calling queue.
              </div>
            </div>
          )}

          {/* Step 4: SUMMARY */}
          {bulkStep === "SUMMARY" && bulkResult && (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-center space-y-1">
                <div className="text-emerald-700 text-xl font-bold">Import Completed</div>
                <div className="text-xs text-emerald-800">{bulkResult.message}</div>
              </div>

              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="p-2 rounded border border-crm-border bg-stone-50">
                  <div className="text-[10px] text-crm-muted uppercase font-bold">Total</div>
                  <div className="text-sm font-bold text-crm-text mt-0.5">{bulkResult.totalProcessed}</div>
                </div>
                <div className="p-2 rounded border border-emerald-200 bg-emerald-50">
                  <div className="text-[10px] text-emerald-800 uppercase font-bold">Imported</div>
                  <div className="text-sm font-bold text-emerald-700 mt-0.5">{bulkResult.importedCount}</div>
                </div>
                <div className="p-2 rounded border border-amber-200 bg-amber-50">
                  <div className="text-[10px] text-amber-800 uppercase font-bold">Skipped</div>
                  <div className="text-sm font-bold text-amber-700 mt-0.5">{bulkResult.skippedCount}</div>
                </div>
                <div className="p-2 rounded border border-red-200 bg-red-50">
                  <div className="text-[10px] text-red-800 uppercase font-bold">Failed</div>
                  <div className="text-sm font-bold text-red-700 mt-0.5">{bulkResult.failedCount}</div>
                </div>
              </div>

              {bulkResult.failures.length > 0 && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 space-y-1.5">
                  <div className="font-semibold text-red-800 text-xs">Unimported / Skipped Rows:</div>
                  <ul className="text-[11px] text-red-700 list-disc list-inside space-y-0.5 max-h-32 overflow-y-auto">
                    {bulkResult.failures.map((f) => (
                      <li key={f.rowNumber}>
                        Row {f.rowNumber}: {f.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-2 flex justify-end border-t border-crm-border">
                <button
                  type="button"
                  onClick={() => {
                    setIsBulkModalOpen(false);
                    setBulkStep("SELECT");
                    setSelectedFile(null);
                    setBulkPreview(null);
                    setBulkResult(null);
                    router.refresh();
                  }}
                  className="px-4 py-1.5 rounded bg-crm-primary text-white font-semibold hover:bg-crm-primary-hover shadow-2xs"
                >
                  Done & View Validation Queue
                </button>
              </div>
            </div>
          )}
        </div>
      </Modal>

      <Toast message={toastMessage} onClose={() => setToastMessage(null)} />
    </AppShell>
  );
}
