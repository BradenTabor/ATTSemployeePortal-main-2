/**
 * DVIR Form Section A: Vehicle / Driver Information
 * 
 * Extracted from DVIRForm.tsx to reduce component size and improve maintainability.
 */

import { DateField } from "../../../../components/forms/GlassyPickers";
import { SectionCard } from "../components";
import { MileageInput } from "../components";
import { cn } from "../../../../lib/utils";
import { AlertTriangle, Truck } from "lucide-react";
import { motion } from "framer-motion";
import type { DVIRFormState } from "../types";
import { TRUCK_NUMBERS, CHIPPER_NUMBERS, TRAILER_NUMBERS } from "../types";

interface SectionAProps {
  form: DVIRFormState;
  setForm: React.Dispatch<React.SetStateAction<DVIRFormState>>;
  previousMileage: number | null;
  getFieldError: (field: keyof DVIRFormState) => string | null;
  shouldShowError: (field: keyof DVIRFormState) => boolean;
  handleFieldBlur: (field: keyof DVIRFormState) => void;
}

export function SectionA({
  form,
  setForm,
  previousMileage,
  getFieldError,
  shouldShowError,
  handleFieldBlur,
}: SectionAProps) {
  return (
    <SectionCard
      title="Section A. Vehicle / Driver Information"
      subtitle="Complete before operating any ATTS vehicle. Fields marked with * are required."
      badge="Required"
    >
      {/* Truck Selection - Full Width for prominence */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* TRUCK NUMBER as dropdown - Enhanced */}
        <div className="sm:col-span-1">
          <label htmlFor="truckNumber" className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2 mb-1">
            <Truck className="w-3.5 h-3.5 text-ink" />
            SELECT TRUCK *
          </label>
          <select
            id="truckNumber"
            name="truckNumber"
            data-testid="truck-number-select"
            value={form.truckNumber}
            onChange={(e) => {
              setForm((prev) => ({ ...prev, truckNumber: e.target.value }));
              handleFieldBlur('truckNumber' as keyof DVIRFormState);
            }}
            onBlur={() => handleFieldBlur('truckNumber' as keyof DVIRFormState)}
            className={cn(
              "w-full rounded-none bg-paper-2",
              "border px-4 py-3 text-base text-ink font-medium",
              "focus:outline-none focus-visible:ring-2 transition-colors",
              shouldShowError('truckNumber' as keyof DVIRFormState) && getFieldError('truckNumber' as keyof DVIRFormState)
                ? "border-danger focus-visible:ring-danger"
                : form.truckNumber 
                  ? "border-ember focus-visible:ring-ember"
                  : "border-line-light focus-visible:ring-ember"
            )}
            title="Select truck number"
            aria-required="true"
            aria-invalid={shouldShowError('truckNumber' as keyof DVIRFormState) && !!getFieldError('truckNumber' as keyof DVIRFormState)}
            aria-describedby={shouldShowError('truckNumber' as keyof DVIRFormState) && getFieldError('truckNumber' as keyof DVIRFormState) ? "truckNumber-error" : undefined}
          >
            <option value="">Select Truck Number</option>
            {TRUCK_NUMBERS.map((num) => (
              <option key={num} value={num}>
                {num}
              </option>
            ))}
          </select>
          {shouldShowError('truckNumber' as keyof DVIRFormState) && getFieldError('truckNumber' as keyof DVIRFormState) && (
            <motion.p 
              id="truckNumber-error"
              role="alert"
              initial={false}
              animate={{ opacity: 1 }}
              className="text-base text-[color:color-mix(in_srgb,var(--danger)_70%,var(--ink))] mt-1 flex items-center gap-1"
            >
              <AlertTriangle className="w-3 h-3" />
              {getFieldError('truckNumber' as keyof DVIRFormState)}
            </motion.p>
          )}
          {form.truckNumber && !shouldShowError('truckNumber' as keyof DVIRFormState) && (
            <motion.p 
              initial={false}
              animate={{ opacity: 1 }}
              className="text-[13px] text-ink mt-1 sm:text-sm"
            >
              ✓ Truck {form.truckNumber} selected
            </motion.p>
          )}
        </div>

        {/* Enhanced Mileage Input */}
        <div className="sm:col-span-1">
          <MileageInput
            value={form.mileage}
            onChange={(val) => setForm((prev) => ({ ...prev, mileage: val }))}
            truckNumber={form.truckNumber}
            previousMileage={previousMileage}
            onBlur={() => handleFieldBlur('mileage' as keyof DVIRFormState)}
          />
          {shouldShowError('mileage' as keyof DVIRFormState) && getFieldError('mileage' as keyof DVIRFormState) && (
            <motion.p
              id="mileage-error"
              role="alert"
              initial={false}
              animate={{ opacity: 1 }}
              className="text-sm text-[color:color-mix(in_srgb,var(--danger)_70%,var(--ink))] mt-1 flex items-center gap-1"
            >
              <AlertTriangle className="w-3 h-3" />
              {getFieldError('mileage' as keyof DVIRFormState)}
            </motion.p>
          )}
        </div>
      </div>
      
      {/* Equipment Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* CHIPPER NUMBER as dropdown */}
        <div>
          <label htmlFor="chipperNumber" className="block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2 mb-1">
            CHIPPER NUMBER
          </label>
          <select
            id="chipperNumber"
            value={form.chipperNumber}
            onChange={(e) => setForm((prev) => ({ ...prev, chipperNumber: e.target.value }))}
            className="w-full rounded-none bg-paper-2 border border-line-light px-3 py-2.5 text-base text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-ember transition-colors"
            title="Select chipper number"
          >
            <option value="">Select Chipper Number</option>
            {CHIPPER_NUMBERS.map((chip) => (
              <option key={chip} value={chip}>
                {chip}
              </option>
            ))}
          </select>
        </div>

        {/* TRAILER NUMBER as dropdown */}
        <div>
          <label htmlFor="trailerNumber" className="block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2 mb-1">
            TRAILER NUMBER
          </label>
          <select
            id="trailerNumber"
            value={form.trailerNumber}
            onChange={(e) => setForm((prev) => ({ ...prev, trailerNumber: e.target.value }))}
            className="w-full rounded-none bg-paper-2 border border-line-light px-3 py-2.5 text-base text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-ember transition-colors"
            title="Select trailer number"
          >
            <option value="">Select Trailer Number</option>
            {TRAILER_NUMBERS.map((trail) => (
              <option key={trail} value={trail}>
                {trail}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="truckGvwr" className="block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2 mb-1">
            TRUCK GVWR
          </label>
          <input
            id="truckGvwr"
            value={form.truckGvwr}
            onChange={(e) => setForm((prev) => ({ ...prev, truckGvwr: e.target.value }))}
            placeholder="e.g., 26,000 lbs"
            className="w-full rounded-none bg-paper-2 border border-line-light px-3 py-2.5 text-base text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember transition-colors"
          />
        </div>

        <div>
          <label htmlFor="trailerChipperGvwr" className="block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2 mb-1">
            TRAILER / CHIPPER GVWR
          </label>
          <input
            id="trailerChipperGvwr"
            value={form.trailerChipperGvwr}
            onChange={(e) => setForm((prev) => ({ ...prev, trailerChipperGvwr: e.target.value }))}
            placeholder="e.g., 14,000 lbs"
            className="w-full rounded-none bg-paper-2 border border-line-light px-3 py-2.5 text-base text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember transition-colors"
          />
        </div>
      </div>

      {/* Medical card required - 44px touch targets for mobile */}
      <div>
        <label className="block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2 mb-1">
          IS A MEDICAL CARD REQUIRED
        </label>
        <div className="flex gap-2 text-base text-ink">
          <label className="inline-flex items-center gap-2 min-h-[44px] px-4 border border-line-light rounded-none cursor-pointer hover:bg-paper-3 has-[:checked]:border-ember has-[:checked]:bg-paper-3 transition-colors">
            <input
              type="radio"
              name="medical_card_required"
              value="YES"
              checked={form.medicalCardRequired === "YES"}
              onChange={() => setForm((prev) => ({ ...prev, medicalCardRequired: "YES" }))}
              className="h-4 w-4 shrink-0 appearance-none rounded-none border border-ink-2 bg-paper checked:border-ember checked:bg-ember"
            />
            YES
          </label>
          <label className="inline-flex items-center gap-2 min-h-[44px] px-4 border border-line-light rounded-none cursor-pointer hover:bg-paper-3 has-[:checked]:border-ember has-[:checked]:bg-paper-3 transition-colors">
            <input
              type="radio"
              name="medical_card_required"
              value="NO"
              checked={form.medicalCardRequired === "NO"}
              onChange={() => setForm((prev) => ({ ...prev, medicalCardRequired: "NO" }))}
              className="h-4 w-4 shrink-0 appearance-none rounded-none border border-ink-2 bg-paper checked:border-ember checked:bg-ember"
            />
            NO
          </label>
        </div>
      </div>

      {/* Driver + License fields */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="driversName" className="block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2 mb-1">
            DRIVERS NAME *
          </label>
          <input
            id="driversName"
            name="driversName"
            autoComplete="name"
            data-testid="drivers-name-input"
            value={form.driversName}
            onChange={(e) => {
              setForm((prev) => ({ ...prev, driversName: e.target.value }));
              handleFieldBlur('driversName' as keyof DVIRFormState);
            }}
            onBlur={() => handleFieldBlur('driversName' as keyof DVIRFormState)}
            placeholder="Enter full name"
            className={cn(
              "w-full rounded-none bg-paper-2 border px-3 py-2 text-base text-ink",
              "focus:outline-none focus-visible:ring-2 transition-colors",
              shouldShowError('driversName' as keyof DVIRFormState) && getFieldError('driversName' as keyof DVIRFormState)
                ? "border-danger focus-visible:ring-danger"
                : "border-line-light focus-visible:ring-ember"
            )}
            aria-required="true"
            aria-invalid={shouldShowError('driversName' as keyof DVIRFormState) && !!getFieldError('driversName' as keyof DVIRFormState)}
            aria-describedby={shouldShowError('driversName' as keyof DVIRFormState) && getFieldError('driversName' as keyof DVIRFormState) ? "driversName-error" : undefined}
          />
          {shouldShowError('driversName' as keyof DVIRFormState) && getFieldError('driversName' as keyof DVIRFormState) && (
            <motion.p 
              id="driversName-error"
              role="alert"
              initial={false}
              animate={{ opacity: 1 }}
              className="text-base text-[color:color-mix(in_srgb,var(--danger)_70%,var(--ink))] mt-1 flex items-center gap-1"
            >
              <AlertTriangle className="w-3 h-3" />
              {getFieldError('driversName' as keyof DVIRFormState)}
            </motion.p>
          )}
        </div>
      </div>

      {/* Driver License Info */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label htmlFor="driversLicenseNumber" className="block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2 mb-1">
            DRIVERS LICENSE NUMBER
          </label>
          <input
            id="driversLicenseNumber"
            autoComplete="off"
            value={form.driversLicenseNumber}
            onChange={(e) => setForm((prev) => ({ ...prev, driversLicenseNumber: e.target.value }))}
            placeholder="Enter license number"
            className="w-full rounded-none bg-paper-2 border border-line-light px-3 py-2 text-base text-ink"
          />
        </div>

        <div>
          <label htmlFor="driversLicenseClass" className="block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2 mb-1">
            DRIVERS LICENSE CLASS
          </label>
          <input
            id="driversLicenseClass"
            value={form.driversLicenseClass}
            onChange={(e) => setForm((prev) => ({ ...prev, driversLicenseClass: e.target.value }))}
            placeholder="e.g., Class A, B, C"
            className="w-full rounded-none bg-paper-2 border border-line-light px-3 py-2 text-base text-ink"
          />
        </div>

        <div>
          <label htmlFor="driversLicenseExp" className="block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2 mb-1">
            DRIVERS LICENSE EXP. (MM/DD/YYYY)
          </label>
          <input
            id="driversLicenseExp"
            value={form.driversLicenseExp}
            onChange={(e) => setForm((prev) => ({ ...prev, driversLicenseExp: e.target.value }))}
            placeholder="MM/DD/YYYY"
            className="w-full rounded-none bg-paper-2 border border-line-light px-3 py-2 text-base text-ink"
          />
        </div>
      </div>

      {/* License required + medical card */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2 mb-1">
            DRIVERS LICENSE REQUIRED
          </label>
          <div className="flex gap-2 text-base text-ink">
            <label className="inline-flex items-center gap-2 min-h-[44px] px-4 border border-line-light rounded-none cursor-pointer hover:bg-paper-3 has-[:checked]:border-ember has-[:checked]:bg-paper-3 transition-colors">
              <input
                type="radio"
                name="drivers_license_required"
                value="YES"
                checked={form.driversLicenseRequired === "YES"}
                onChange={() => setForm((prev) => ({ ...prev, driversLicenseRequired: "YES" }))}
                className="h-4 w-4 shrink-0 appearance-none rounded-none border border-ink-2 bg-paper checked:border-ember checked:bg-ember"
              />
              YES
            </label>
            <label className="inline-flex items-center gap-2 min-h-[44px] px-4 border border-line-light rounded-none cursor-pointer hover:bg-paper-3 has-[:checked]:border-ember has-[:checked]:bg-paper-3 transition-colors">
              <input
                type="radio"
                name="drivers_license_required"
                value="NO"
                checked={form.driversLicenseRequired === "NO"}
                onChange={() => setForm((prev) => ({ ...prev, driversLicenseRequired: "NO" }))}
                className="h-4 w-4 shrink-0 appearance-none rounded-none border border-ink-2 bg-paper checked:border-ember checked:bg-ember"
              />
              NO
            </label>
          </div>
        </div>

        <div>
          <label className="block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2 mb-1">
            DO YOU HAVE A MEDICAL CARD
          </label>
          <div className="flex gap-2 text-base text-ink">
            <label className="inline-flex items-center gap-2 min-h-[44px] px-4 border border-line-light rounded-none cursor-pointer hover:bg-paper-3 has-[:checked]:border-ember has-[:checked]:bg-paper-3 transition-colors">
              <input
                type="radio"
                name="has_medical_card"
                value="YES"
                checked={form.hasMedicalCard === "YES"}
                onChange={() => setForm((prev) => ({ ...prev, hasMedicalCard: "YES" }))}
                className="h-4 w-4 shrink-0 appearance-none rounded-none border border-ink-2 bg-paper checked:border-ember checked:bg-ember"
              />
              YES
            </label>
            <label className="inline-flex items-center gap-2 min-h-[44px] px-4 border border-line-light rounded-none cursor-pointer hover:bg-paper-3 has-[:checked]:border-ember has-[:checked]:bg-paper-3 transition-colors">
              <input
                type="radio"
                name="has_medical_card"
                value="NO"
                checked={form.hasMedicalCard === "NO"}
                onChange={() => setForm((prev) => ({ ...prev, hasMedicalCard: "NO" }))}
                className="h-4 w-4 shrink-0 appearance-none rounded-none border border-ink-2 bg-paper checked:border-ember checked:bg-ember"
              />
              NO
            </label>
          </div>
        </div>
      </div>

      {/* Medical card exp + copies */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <DateField
          label="MEDICAL CARD EXPIRATION (MM/DD/YYYY)"
          value={form.medicalCardExp}
          onValueChange={(val) => setForm((prev) => ({ ...prev, medicalCardExp: val }))}
          helperText="Required for DOT compliance"
          containerClassName="min-w-0 text-ink [&_p]:text-sm [&_p]:text-ink-2 [&_button]:text-ink"
          labelClassName="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2"
          className="!min-h-11 !rounded-none !border-line-light !bg-paper-2 !text-ink focus-visible:ring-ember"
        />

        <div>
          <label className="block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2 mb-1">
            COPY OF REGISTRATION
          </label>
          <div className="flex gap-2 text-base text-ink">
            <label className="inline-flex items-center gap-2 min-h-[44px] px-4 border border-line-light rounded-none cursor-pointer hover:bg-paper-3 has-[:checked]:border-ember has-[:checked]:bg-paper-3 transition-colors">
              <input
                type="radio"
                name="copy_registration"
                value="YES"
                checked={form.copyOfRegistration === "YES"}
                onChange={() => setForm((prev) => ({ ...prev, copyOfRegistration: "YES" }))}
                className="h-4 w-4 shrink-0 appearance-none rounded-none border border-ink-2 bg-paper checked:border-ember checked:bg-ember"
              />
              YES
            </label>
            <label className="inline-flex items-center gap-2 min-h-[44px] px-4 border border-line-light rounded-none cursor-pointer hover:bg-paper-3 has-[:checked]:border-ember has-[:checked]:bg-paper-3 transition-colors">
              <input
                type="radio"
                name="copy_registration"
                value="NO"
                checked={form.copyOfRegistration === "NO"}
                onChange={() => setForm((prev) => ({ ...prev, copyOfRegistration: "NO" }))}
                className="h-4 w-4 shrink-0 appearance-none rounded-none border border-ink-2 bg-paper checked:border-ember checked:bg-ember"
              />
              NO
            </label>
          </div>
        </div>

        <div>
          <label className="block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2 mb-1">
            COPY OF INSURANCE
          </label>
          <div className="flex gap-2 text-base text-ink">
            <label className="inline-flex items-center gap-2 min-h-[44px] px-4 border border-line-light rounded-none cursor-pointer hover:bg-paper-3 has-[:checked]:border-ember has-[:checked]:bg-paper-3 transition-colors">
              <input
                type="radio"
                name="copy_insurance"
                value="YES"
                checked={form.copyOfInsurance === "YES"}
                onChange={() => setForm((prev) => ({ ...prev, copyOfInsurance: "YES" }))}
                className="h-4 w-4 shrink-0 appearance-none rounded-none border border-ink-2 bg-paper checked:border-ember checked:bg-ember"
              />
              YES
            </label>
            <label className="inline-flex items-center gap-2 min-h-[44px] px-4 border border-line-light rounded-none cursor-pointer hover:bg-paper-3 has-[:checked]:border-ember has-[:checked]:bg-paper-3 transition-colors">
              <input
                type="radio"
                name="copy_insurance"
                value="NO"
                checked={form.copyOfInsurance === "NO"}
                onChange={() => setForm((prev) => ({ ...prev, copyOfInsurance: "NO" }))}
                className="h-4 w-4 shrink-0 appearance-none rounded-none border border-ink-2 bg-paper checked:border-ember checked:bg-ember"
              />
              NO
            </label>
          </div>
        </div>
      </div>
    </SectionCard>
  );
}
