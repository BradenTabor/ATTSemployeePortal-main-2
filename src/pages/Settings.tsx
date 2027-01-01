/**
 * User Settings Page
 * 
 * CANOPY / ORBITAL settings management page featuring:
 * - Saved Contact Templates management
 * - Saved Work Locations management
 * - Digital Signature management
 * - Form Preferences (UI settings)
 * 
 * Saved data and form preferences, framed for field use.
 */

import { useState, useMemo, useSyncExternalStore } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import {
  Settings as SettingsIcon,
  Users,
  MapPin,
  PenTool,
  Sliders,
  Plus,
  Trash2,
  Star,
  Edit3,
  Loader2,
  Sparkles,
  Save,
  RotateCcw,
  CloudSun,
  Navigation,
} from 'lucide-react';
import { toast } from '../lib/toast';
import DashboardLayout from '../layouts/DashboardLayout';
import { cn } from '../lib/utils';
import { getDeviceCapabilities } from '../lib/mobilePerf';
import {
  useUserPreferences,
  useUserContactTemplates,
  useUserSignature,
  useUserSavedLocations,
  type ContactTemplate,
} from '../hooks/user';

// Shared treatments stay local to this settings surface.
const eyebrowClass = 'font-mono text-[13px] font-medium uppercase tracking-[0.12em]';
const fieldClass = 'min-h-11 min-w-0 w-full rounded-none border border-line-light bg-paper px-3 py-2 text-base text-ink placeholder:text-[#6A6966] [color-scheme:light] sm:text-sm';
const quietButtonClass = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-line-dark bg-transparent px-3 py-2 text-sm font-medium text-bone hover:bg-surface-2 motion-safe:transition-colors disabled:border-dashed disabled:text-bone-2';
const paperButtonClass = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-line-light bg-transparent px-3 py-2 text-sm font-medium text-ink hover:bg-ink/5 motion-safe:transition-colors disabled:border-dashed disabled:text-ink-2';
const primaryButtonClass = 'cta-verdant cta-shape-tab anim-glint inline-flex min-h-11 items-center justify-center gap-2 border px-3 py-2 text-sm font-semibold motion-safe:transition-colors disabled:border-dashed disabled:bg-transparent disabled:text-ink-2';
const iconButtonClass = 'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-none border border-line-dark text-bone-2 hover:border-ember hover:bg-ember/10 hover:text-ember motion-safe:transition-colors';
const rowClass = 'anim-lift relative flex min-w-0 flex-wrap items-center justify-between gap-3 border border-line-dark bg-surface-2 p-3 motion-safe:hover:!-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none';
const paperInsetClass = 'relative border border-line-light bg-paper p-4 text-ink [--canopy-disabled-text:#6A6966] [--line-dark:rgba(39,38,37,0.24)]';

function FrameTicks({ paper = false }: { paper?: boolean }) {
  return (
    <div aria-hidden="true" className={cn('pointer-events-none absolute inset-px', paper ? 'text-ink' : 'text-bone-2')}>
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </div>
  );
}

function SettingsSkeleton() {
  return (
    <div role="status" aria-label="Loading settings" className="relative space-y-3 border border-line-dark bg-surface-2 p-4 [--line-dark:rgba(224,222,215,0.24)]">
      <FrameTicks />
      <span className="sr-only">Loading your saved settings…</span>
      {[0, 1, 2].map((row) => (
        <div key={row} aria-hidden="true" className="flex items-center gap-3 border-b border-line-dark pb-3 last:border-0 last:pb-0">
          <div className="h-11 w-11 shrink-0 border border-line-dark bg-bone/15" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-2/3 bg-bone/20" />
            <div className="h-3 w-5/6 bg-bone/15" />
          </div>
        </div>
      ))}
    </div>
  );
}

function SaveError({ message, onRetry }: { message: string | null; onRetry: () => void }) {
  if (!message) return null;
  return (
    <div role="alert" className="relative mb-4 border border-danger bg-surface-1 p-3 text-sm leading-relaxed text-bone">
      <FrameTicks />
      <p>{message}</p>
      <button type="button" onClick={onRetry} className={cn(quietButtonClass, 'mt-2')}>Try again</button>
    </div>
  );
}

interface SettingsSectionProps {
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  action?: React.ReactNode;
  badge?: string | number;
  paper?: boolean;
}

const sectionLabels: Record<string, { number: string; id: string }> = {
  'Contact Templates': { number: '01', id: 'settings-contacts' },
  'Saved Locations': { number: '02', id: 'settings-locations' },
  'Saved Signature': { number: '03', id: 'settings-signature' },
  'Form Preferences': { number: '04', id: 'settings-preferences' },
};

function SettingsSection({ title, subtitle, icon, children, action, badge, paper = false }: SettingsSectionProps) {
  const section = sectionLabels[title];
  return (
    <section
      id={section.id}
      aria-labelledby={`${section.id}-title`}
      className={cn(
        'anim-lift relative min-w-0 scroll-mt-[calc(var(--app-header-h)+24px)] border p-4 motion-safe:hover:!-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none sm:p-6',
        paper ? 'border-line-light bg-paper text-ink [--canopy-disabled-text:#6A6966] [--line-dark:rgba(39,38,37,0.24)]' : 'border-line-dark bg-surface-1 text-bone',
      )}
    >
      <FrameTicks paper={paper} />
      <div className={cn('mb-3 border-b pb-3 sm:mb-5 sm:pb-5', paper ? 'border-line-light' : 'border-line-dark')}>
        <div className="mb-2 flex items-center justify-between gap-3 sm:mb-4">
          <p className={cn(eyebrowClass, paper ? 'text-ink-2' : 'text-bone-2')}>{section.number} / Personal setup</p>
          <span aria-hidden="true" className={cn('flex h-8 w-8 items-center justify-center border', paper ? 'border-line-light' : 'border-line-dark')}>{icon}</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <h2 id={`${section.id}-title`} className="font-display text-xl font-semibold leading-tight tracking-[-0.03em] sm:text-2xl">{title}</h2>
            {badge !== undefined && <span className={cn('border px-2 py-1 font-mono text-sm tabular-nums', paper ? 'border-line-light text-ink-2' : 'border-line-dark text-bone-2')}>{badge}</span>}
          </div>
          {action}
        </div>
        {subtitle && <p className={cn('mt-2 text-sm leading-relaxed', paper ? 'text-ink-2' : 'text-bone-2')}>{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

// ============================================================================
// CONTACT TEMPLATES SECTION
// ============================================================================

function ContactTemplatesSection() {
  const {
    templates,
    isLoading,
    createTemplate,
    updateTemplate,
    deleteTemplate,
    setAsDefault,
  } = useUserContactTemplates();

  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    oc_contact: '',
    doc_contact: '',
    gf_contact: '',
    safety_contact: '',
    is_default: false,
  });

  const resetForm = () => {
    setFormData({
      name: '',
      oc_contact: '',
      doc_contact: '',
      gf_contact: '',
      safety_contact: '',
      is_default: false,
    });
    setShowAddForm(false);
    setEditingId(null);
  };

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<{
    message: string;
    data: typeof formData;
    editingId: string | null;
  } | null>(null);

  const showSaveError = (message: string) => {
    setSaveError({ message, data: { ...formData }, editingId });
  };

  const handleSave = async () => {
    if (!formData.name.trim()) return;

    setSaveError(null);
    setIsSaving(true);
    try {
      if (editingId) {
        const success = await updateTemplate(editingId, formData);
        if (success) {
          toast.success('Template Updated', 'Contact template has been updated');
        } else {
          toast.error('Update Failed', 'Could not update the contact template');
          showSaveError('Could not update the contact template. Your entries are available to try again.');
        }
      } else {
        const result = await createTemplate(formData);
        if (result) {
          toast.success('Template Saved', `"${formData.name}" has been saved`);
        } else {
          toast.error('Save Failed', 'Could not save the contact template');
          showSaveError('Could not save the contact template. Your entries are available to try again.');
        }
      }
      resetForm();
    } catch {
      toast.error('Error', 'Something went wrong. Please try again.');
      showSaveError('Something went wrong. Check your connection and try saving again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleEdit = (template: ContactTemplate) => {
    setFormData({
      name: template.name,
      oc_contact: template.oc_contact || '',
      doc_contact: template.doc_contact || '',
      gf_contact: template.gf_contact || '',
      safety_contact: template.safety_contact || '',
      is_default: template.is_default,
    });
    setEditingId(template.id);
    setShowAddForm(true);
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Delete this contact template?')) {
      await deleteTemplate(id);
    }
  };

  if (isLoading) {
    return (
      <SettingsSection
        title="Contact Templates"
        subtitle="Quick-fill emergency contacts"
        icon={<Users className="w-5 h-5 text-bone" />}
      >
        <div className="min-w-0"><SettingsSkeleton /></div>
      </SettingsSection>
    );
  }

  return (
    <SettingsSection
      title="Contact Templates"
      subtitle="Quick-fill emergency contacts in JSA forms"
      icon={<Users className="w-5 h-5 text-bone" />}
      badge={templates.length}
      action={
        !showAddForm && (
          <motion.button
            onClick={() => setShowAddForm(true)}
            className={primaryButtonClass}
          >
            <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            <span className="hidden sm:inline">Add Template</span>
            <span className="sm:hidden">Add</span>
          </motion.button>
        )
      }
    >
      {/* Add/Edit Form */}
      <SaveError
        message={saveError?.message ?? null}
        onRetry={() => {
          if (!saveError) return;
          setFormData(saveError.data);
          setEditingId(saveError.editingId);
          setSaveError(null);
          setShowAddForm(true);
        }}
      />
      <AnimatePresence>
        {showAddForm && (
          <motion.div
            key="settings-editor"
            initial={false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="mb-3 sm:mb-4 overflow-hidden"
          >
            <div className={cn(paperInsetClass, 'space-y-3')}>
              <FrameTicks paper />
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                aria-label="Template name (e.g., Morning Crew)"
                placeholder="Template name (e.g., Morning Crew)"
                className={fieldClass}
              />
              
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={formData.oc_contact}
                  onChange={(e) => setFormData({ ...formData, oc_contact: e.target.value })}
                  aria-label="OC Contact"
                  placeholder="OC Contact"
                  className={fieldClass}
                />
                <input
                  type="text"
                  value={formData.doc_contact}
                  onChange={(e) => setFormData({ ...formData, doc_contact: e.target.value })}
                  aria-label="DOC Contact"
                  placeholder="DOC Contact"
                  className={fieldClass}
                />
                <input
                  type="text"
                  value={formData.gf_contact}
                  onChange={(e) => setFormData({ ...formData, gf_contact: e.target.value })}
                  aria-label="GF Contact"
                  placeholder="GF Contact"
                  className={fieldClass}
                />
                <input
                  type="text"
                  value={formData.safety_contact}
                  onChange={(e) => setFormData({ ...formData, safety_contact: e.target.value })}
                  aria-label="Safety Contact"
                  placeholder="Safety Contact"
                  className={fieldClass}
                />
              </div>

              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={formData.is_default}
                  onChange={(e) => setFormData({ ...formData, is_default: e.target.checked })}
                  className="h-5 w-5 rounded-none border-line-light accent-ember"
                />
                <span className="hidden sm:inline">Set as default (auto-fill when starting new JSA)</span>
                <span className="sm:hidden">Set as default</span>
              </label>

              <div className="flex gap-2 pt-1 sm:pt-2">
                <button
                  type="button"
                  onClick={resetForm}
                  disabled={isSaving}
                  aria-label="Cancel editing contact template"
                  className={cn(paperButtonClass, 'flex-1')}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={!formData.name.trim() || isSaving}
                  aria-label={isSaving ? "Saving template" : editingId ? "Update contact template" : "Save contact template"}
                  className={cn(primaryButtonClass, 'flex-1')}
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 motion-safe:animate-spin" aria-hidden />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden />
                      {editingId ? 'Update' : 'Save'}
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Templates List */}
      {templates.length === 0 ? (
        <div className="relative border border-line-dark px-4 py-5 text-left sm:py-8">
          <FrameTicks />
          <Users className="w-10 h-10 sm:w-12 sm:h-12 text-bone-2 mb-4" />
          <p className="text-sm text-bone">No contact templates saved yet</p>
          <p className="text-sm leading-relaxed text-bone-2 mt-1">
            Add a template to quickly fill contacts in JSA forms
          </p>
        </div>
      ) : (
        <motion.div className="anim-stagger space-y-1.5 sm:space-y-2">
          {templates.map((template) => (
            <motion.div
              key={template.id}
              className={rowClass}
            >
              <FrameTicks />
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                {template.is_default && (
                  <Star className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ember flex-shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-bone break-words">{template.name}</p>
                  <p className="text-sm leading-relaxed text-bone-2">
                    Used {template.use_count} times
                  </p>
                </div>
              </div>
              
              {/* Actions remain visible for touch and keyboard access. */}
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                {!template.is_default && (
                  <button
                    type="button"
                    onClick={() => setAsDefault(template.id)}
                    className={iconButtonClass}
                    title="Set as default"
                    aria-label={`Set ${template.name} as default contact template`}
                  >
                    <Star className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleEdit(template)}
                  className={iconButtonClass}
                  title="Edit"
                  aria-label={`Edit ${template.name}`}
                >
                  <Edit3 className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(template.id)}
                  className={iconButtonClass}
                  title="Delete"
                  aria-label={`Delete ${template.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden />
                </button>
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}
    </SettingsSection>
  );
}

// ============================================================================
// SAVED LOCATIONS SECTION
// ============================================================================

function SavedLocationsSection() {
  const {
    locations,
    isLoading,
    saveLocation,
    deleteLocation,
  } = useUserSavedLocations();

  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    address: '',
    nearest_hospital: '',
    nearest_clinic: '',
    circuit_number: '',
  });

  const resetForm = () => {
    setFormData({
      name: '',
      address: '',
      nearest_hospital: '',
      nearest_clinic: '',
      circuit_number: '',
    });
    setShowAddForm(false);
  };

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!formData.name.trim() || !formData.address.trim()) return;
    
    setSaveError(null);
    setIsSaving(true);
    try {
      const result = await saveLocation(formData);
      if (result) {
        toast.success('Location Saved', `"${formData.name}" has been saved`);
        resetForm();
      } else {
        toast.error('Save Failed', 'Could not save the location');
        setSaveError('Could not save the location. Check your connection and try saving again.');
      }
    } catch {
      toast.error('Error', 'Something went wrong. Please try again.');
      setSaveError('Something went wrong. Check your connection and try saving again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Delete this saved location?')) {
      await deleteLocation(id);
    }
  };

  if (isLoading) {
    return (
      <SettingsSection
        title="Saved Locations"
        subtitle="Quick-select work sites"
        icon={<MapPin className="w-5 h-5 text-bone" />}
      >
        <div className="min-w-0"><SettingsSkeleton /></div>
      </SettingsSection>
    );
  }

  return (
    <SettingsSection
      title="Saved Locations"
      subtitle="Quick-select work sites with auto-fill"
      icon={<MapPin className="w-5 h-5 text-bone" />}
      badge={locations.length}
      action={
        !showAddForm && (
          <motion.button
            onClick={() => setShowAddForm(true)}
            className={primaryButtonClass}
          >
            <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            <span className="hidden sm:inline">Add Location</span>
            <span className="sm:hidden">Add</span>
          </motion.button>
        )
      }
    >
      {/* Add Form */}
      <SaveError message={saveError} onRetry={() => { setSaveError(null); setShowAddForm(true); }} />
      <AnimatePresence>
        {showAddForm && (
          <motion.div
            key="settings-editor"
            initial={false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="mb-3 sm:mb-4 overflow-hidden"
          >
            <div className={cn(paperInsetClass, 'space-y-3')}>
              <FrameTicks paper />
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                aria-label="Location name (e.g., Downtown Site)"
                placeholder="Location name (e.g., Downtown Site)"
                className={fieldClass}
              />
              <input
                type="text"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                aria-label="Address"
                placeholder="Address"
                className={fieldClass}
              />
              
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  value={formData.nearest_hospital}
                  onChange={(e) => setFormData({ ...formData, nearest_hospital: e.target.value })}
                  aria-label="Nearest Hospital"
                  placeholder="Nearest Hospital"
                  className={fieldClass}
                />
                <input
                  type="text"
                  value={formData.nearest_clinic}
                  onChange={(e) => setFormData({ ...formData, nearest_clinic: e.target.value })}
                  aria-label="Nearest Clinic"
                  placeholder="Nearest Clinic"
                  className={fieldClass}
                />
                <input
                  type="text"
                  value={formData.circuit_number}
                  onChange={(e) => setFormData({ ...formData, circuit_number: e.target.value })}
                  aria-label="Circuit #"
                  placeholder="Circuit #"
                  className={fieldClass}
                />
              </div>

              <div className="flex gap-2 pt-1 sm:pt-2">
                <button
                  type="button"
                  onClick={resetForm}
                  disabled={isSaving}
                  aria-label="Cancel editing location"
                  className={cn(paperButtonClass, 'flex-1')}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={!formData.name.trim() || !formData.address.trim() || isSaving}
                  aria-label={isSaving ? "Saving location..." : "Save location"}
                  className={cn(primaryButtonClass, 'flex-1')}
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 motion-safe:animate-spin" aria-hidden />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden />
                      Save
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Locations List */}
      {locations.length === 0 ? (
        <div className="relative border border-line-dark px-4 py-5 text-left sm:py-8">
          <FrameTicks />
          <MapPin className="w-10 h-10 sm:w-12 sm:h-12 text-bone-2 mb-4" />
          <p className="text-sm text-bone">No saved locations yet</p>
          <p className="text-sm leading-relaxed text-bone-2 mt-1">
            Save work sites for quick selection in forms
          </p>
        </div>
      ) : (
        <motion.div className="anim-stagger space-y-1.5 sm:space-y-2">
          {locations.map((location) => (
            <motion.div
              key={location.id}
              className={rowClass}
            >
              <FrameTicks />
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <Navigation className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-bone flex-shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-bone break-words">{location.name}</p>
                  <p className="text-sm leading-relaxed text-bone-2 break-words">{location.address}</p>
                </div>
              </div>
              
              {/* Delete button - always visible on mobile */}
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                <button
                  type="button"
                  onClick={() => handleDelete(location.id)}
                  className={iconButtonClass}
                  title="Delete"
                  aria-label={`Delete location ${location.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden />
                </button>
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}
    </SettingsSection>
  );
}

// ============================================================================
// SIGNATURE SECTION
// ============================================================================

function SignatureSection() {
  const {
    signature,
    hasSignature,
    isLoading,
    deleteSignature,
  } = useUserSignature();

  const handleDelete = async () => {
    if (window.confirm('Delete your saved signature? You can create a new one in any JSA form.')) {
      await deleteSignature();
    }
  };

  if (isLoading) {
    return (
      <SettingsSection
        title="Saved Signature"
        paper
        subtitle="Digital signature for forms"
        icon={<PenTool className="w-5 h-5 text-ink" />}
      >
        <div className="min-w-0"><SettingsSkeleton /></div>
      </SettingsSection>
    );
  }

  return (
    <SettingsSection
      title="Saved Signature"
      paper
      subtitle="Quick-apply in JSA review step"
      icon={<PenTool className="w-4 h-4 sm:w-5 sm:h-5 text-ink" />}
    >
      {hasSignature && signature ? (
        <div className="space-y-3 sm:space-y-4">
          <div className="relative border border-line-light bg-paper p-4">
            <FrameTicks paper />
            <p className={cn(eyebrowClass, 'mb-4 text-ink-2')}>Your Saved Signature</p>
            {signature.signature_type === 'canvas' ? (
              <img
                src={signature.signature_data}
                alt="Your signature"
                className="mx-auto h-20 max-w-full border border-line-light bg-paper p-2 object-contain"
              />
            ) : (
              <p className="break-words text-center text-xl font-semibold text-ink">
                {signature.typed_name}
              </p>
            )}
            <p className="mt-3 text-center text-sm text-ink-2">
              Saved {new Date(signature.updated_at).toLocaleDateString()}
            </p>
          </div>

          <button
            type="button"
            onClick={handleDelete}
            aria-label="Delete saved signature"
            className={cn(paperButtonClass, 'w-full')}
          >
            <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden />
            Delete Saved Signature
          </button>
        </div>
      ) : (
        <div className="relative border border-line-light px-4 py-8 text-left">
          <FrameTicks paper />
          <PenTool className="w-10 h-10 sm:w-12 sm:h-12 text-ink-2 mb-4" />
          <p className="text-sm text-ink">No signature saved</p>
          <p className="text-sm leading-relaxed text-ink-2 mt-1">
            Draw and save your signature in any JSA form's review step
          </p>
        </div>
      )}
    </SettingsSection>
  );
}

// ============================================================================
// PREFERENCES SECTION
// ============================================================================

function PreferencesSection() {
  const { preferences, isLoading, updatePreference, resetToDefaults } = useUserPreferences();

  const toggleItems = [
    {
      key: 'smart_defaults_expanded' as const,
      label: 'Expand Smart Suggestions',
      description: 'Automatically expand AI suggestions panel',
      icon: Sparkles,
    },
    {
      key: 'auto_detect_location' as const,
      label: 'Auto-Detect Location',
      description: 'Use GPS to suggest work location',
      icon: Navigation,
    },
    {
      key: 'auto_detect_weather' as const,
      label: 'Auto-Detect Weather',
      description: 'Pre-fill weather based on location',
      icon: CloudSun,
    },
    {
      key: 'show_completion_celebrations' as const,
      label: 'Show Celebrations',
      description: 'Celebrate when forms are completed',
      icon: Sparkles,
    },
  ];

  if (isLoading) {
    return (
      <SettingsSection
        title="Form Preferences"
        paper
        subtitle="Customize your experience"
        icon={<Sliders className="w-5 h-5 text-ink" />}
      >
        <div className="min-w-0"><SettingsSkeleton /></div>
      </SettingsSection>
    );
  }

  return (
    <SettingsSection
      title="Form Preferences"
      paper
      subtitle="Customize your form experience"
      icon={<Sliders className="w-4 h-4 sm:w-5 sm:h-5 text-ink" />}
      action={
        <motion.button
          type="button"
          onClick={resetToDefaults}
          aria-label="Reset form preferences to defaults"
          className={paperButtonClass}
        >
          <RotateCcw className="w-3 h-3 sm:w-3.5 sm:h-3.5" aria-hidden />
          Reset
        </motion.button>
      }
    >
      <motion.div className="anim-stagger space-y-1.5 sm:space-y-2">
        {toggleItems.map((item) => (
          <motion.div
            key={item.key}
            className="flex min-w-0 items-center justify-between gap-3 border-b border-line-light py-4 first:pt-0 last:border-0 last:pb-0"
          >
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <div className="hidden h-9 w-9 shrink-0 items-center justify-center border border-line-light sm:flex">
                <item.icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink break-words">{item.label}</p>
                <p className="text-sm leading-relaxed text-ink-2 break-words">{item.description}</p>
              </div>
            </div>
            
            <button
              type="button"
              onClick={() => updatePreference(item.key, !preferences[item.key])}
              aria-label={`${preferences[item.key] ? "Disable" : "Enable"} ${item.label}`}
              role="switch"
              aria-checked={preferences[item.key]}
              className="group flex h-11 w-14 shrink-0 items-center rounded-none bg-transparent"
            >
              <span aria-hidden="true" className={cn('relative h-7 w-full border motion-safe:transition-colors', preferences[item.key] ? 'border-ember bg-ember/10 group-hover:bg-ember/20' : 'border-ink/40 bg-transparent group-hover:border-ink')}>
                <span className={cn('absolute left-1 top-1 h-4 w-4 border motion-safe:transition-transform', preferences[item.key] ? 'translate-x-6 border-ember bg-ember/20' : 'border-ink-2 bg-ink-2')} />
              </span>
            </button>
          </motion.div>
        ))}
      </motion.div>
    </SettingsSection>
  );
}

// ============================================================================
// MAIN SETTINGS PAGE
// ============================================================================

function subscribeToConnection(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

export default function Settings() {
  const capsData = useMemo(() => getDeviceCapabilities(), []);
  const enableAnimations = !capsData.prefersReducedMotion && !capsData.isLowEnd;
  const isOnline = useSyncExternalStore(subscribeToConnection, () => navigator.onLine, () => true);

  return (
    <DashboardLayout title="Settings" pageHeading>
      <MotionConfig reducedMotion="user" transition={{ duration: enableAnimations ? 0.12 : 0 }}>
        <div className="mx-auto w-full min-w-0 max-w-[1200px] pb-8 pt-2 font-body sm:pt-6">
          <header className="relative mb-3 border border-line-dark bg-surface-1 p-4 sm:mb-8 sm:p-8">
            <FrameTicks />
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className={cn(eyebrowClass, 'mb-2 pr-8 text-bone-2 sm:mb-5 sm:pr-0')}>00 / Field preferences</p>
                <h1 className="type-novel anim-ink-in text-[clamp(1.75rem,7.7vw,2rem)] text-bone sm:text-[clamp(2.5rem,5vw,4rem)]">Settings, <span className="type-editorial-alt">yours.</span></h1>
                <p className="mt-4 hidden max-w-[50ch] text-base leading-relaxed text-bone-2 sm:block">Manage your saved data and preferences.</p>
              </div>
              <div aria-hidden="true" className="pointer-events-none absolute right-3 top-3 flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden sm:relative sm:right-auto sm:top-auto sm:h-28 sm:w-40">
                <svg focusable="false" viewBox="0 0 160 112" fill="none" className="pointer-events-none absolute inset-0 h-full w-full text-blueprint">
                  <g stroke="currentColor" strokeWidth="1">
                    <path d="M8 12H152V100H8ZM8 36H152M8 76H152M36 12V100M124 12V100" strokeOpacity="0.25" />
                    <path d="M80 4V108M0 56H160" strokeDasharray="2 5" strokeOpacity="0.4" />
                    <path d="M48 28H112V84H48Z" strokeOpacity="0.6" />
                    <path d="M2 12H14M8 6V18M146 100H158M152 94V106" strokeOpacity="0.8" />
                  </g>
                </svg>
                <SettingsIcon className="relative h-4 w-4 text-bone sm:h-8 sm:w-8" />
              </div>
            </div>
            <nav aria-label="Settings sections" className="mt-3 grid grid-cols-4 gap-1 border-t border-line-dark pt-3 sm:mt-6 sm:flex sm:flex-wrap sm:gap-2 sm:pt-5">
              {[
                ['01', 'Contacts', 'settings-contacts'],
                ['02', 'Locations', 'settings-locations'],
                ['03', 'Signature', 'settings-signature'],
                ['04', 'Preferences', 'settings-preferences'],
              ].map(([number, label, id]) => (
                <a key={id} href={`#${id}`} className="anim-underline-draw inline-flex min-h-11 items-center justify-center gap-2 border border-line-dark px-1 text-[13px] text-bone-2 hover:border-ember hover:bg-ember/10 hover:text-ember motion-safe:transition-colors sm:px-3 sm:text-sm">
                  <span className="hidden font-mono text-[13px] sm:inline">{number}</span>{label}
                </a>
              ))}
            </nav>
          </header>

          {!isOnline && (
            <aside role="status" className="mb-6 flex items-start gap-3 border border-line-dark bg-surface-2 p-4 text-sm leading-relaxed text-bone-2">
              <span aria-hidden="true" className="mt-1.5 h-2 w-2 shrink-0 bg-ember" />
              <p><strong className="font-medium text-bone">You’re offline.</strong> You can review settings already loaded on this device. Reconnect to save changes or load saved data from your account.</p>
            </aside>
          )}

          <div className="space-y-4 sm:space-y-8">
            <div className="anim-stagger grid items-start gap-4 sm:gap-6 lg:grid-cols-2">
              <ContactTemplatesSection />
              <SavedLocationsSection />
            </div>
            <div className="anim-stagger grid items-start gap-4 sm:gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
              <SignatureSection />
              <PreferencesSection />
            </div>
          </div>
        </div>
      </MotionConfig>
    </DashboardLayout>
  );
}
