import React, { useRef } from 'react';
import { Paperclip, Trash2, Upload, X } from 'lucide-react';
import type {
  DocsSharedStatus,
  EntityAlertStatus,
  EntityProfile,
  EntityType,
  ParsedPiItem,
  PaymentStatus,
  PiEbsStatus,
  PiStatus,
  RightPanelState,
  RightPanelTab,
} from '../types';
import { fmtNum, fmtShortDate } from '../utils/merchLogic';

interface RightDetailPanelProps {
  panel: RightPanelState;
  profile: EntityProfile | null;
  alerts: EntityAlertStatus | null;
  parsedPiItems: ParsedPiItem[];
  onClose: () => void;
  onSwitchTab: (tab: RightPanelTab) => void;
  onUpdateField: <K extends keyof EntityProfile>(
    entityType: EntityType,
    entityName: string,
    field: K,
    value: EntityProfile[K],
    season?: string,
    buyer?: string
  ) => void;
  onQuickMakeReq: (
    entityType: EntityType,
    entityName: string,
    season?: string,
    buyer?: string
  ) => void;
  onQuickMarkInhouse: (
    entityType: EntityType,
    entityName: string,
    season?: string,
    buyer?: string
  ) => void;
  onUploadAttachment: (
    entityType: EntityType,
    entityName: string,
    fieldName: 'ttFileName' | 'packingListName',
    file: File,
    season?: string,
    buyer?: string
  ) => void;
  onRemoveAttachment: (
    entityType: EntityType,
    entityName: string,
    fieldName: 'ttFileName' | 'packingListName',
    season?: string,
    buyer?: string
  ) => void;
  onPreviewAttachment: (
    entityType: EntityType,
    entityName: string,
    fieldName: 'ttFileName' | 'packingListName',
    season?: string,
    buyer?: string
  ) => void;
  onUploadPiFile: (file: File) => void;
  onLoadSamplePi: () => void;
  onSyncParsedPi: () => void;
  onRenameEntity?: (entityType: EntityType, oldName: string, newName: string) => void;
}

const PI_STATUSES: PiStatus[] = ['Pending', 'Received', 'Checked', 'Revised', 'Approved'];
const PAYMENT_STATUSES: PaymentStatus[] = ['LC Shared', 'RTGS Shared', 'TT Shared', 'Pending'];
const EBS_STATUSES: PiEbsStatus[] = ['Pending', 'Done', 'N/A'];
const DOCS_STATUSES: DocsSharedStatus[] = ['Yes', 'No', 'Partial'];

export const RightDetailPanel: React.FC<RightDetailPanelProps> = ({
  panel,
  profile,
  alerts,
  parsedPiItems,
  onClose,
  onSwitchTab,
  onUpdateField,
  onQuickMakeReq,
  onQuickMarkInhouse,
  onUploadAttachment,
  onRemoveAttachment,
  onPreviewAttachment,
  onUploadPiFile,
  onLoadSamplePi,
  onSyncParsedPi,
  onRenameEntity,
}) => {
  const ttInputRef = useRef<HTMLInputElement>(null);
  const pklInputRef = useRef<HTMLInputElement>(null);
  const piFileInputRef = useRef<HTMLInputElement>(null);
  const [nameDraft, setNameDraft] = React.useState(panel.entityName);

  React.useEffect(() => {
    setNameDraft(panel.entityName);
  }, [panel.entityName, panel.entityType]);

  const isOpen = panel.open && Boolean(panel.entityName) && Boolean(profile) && Boolean(alerts);
  const isMill = panel.entityType === 'mill';

  const totalParsed = parsedPiItems.reduce((s, it) => s + (Number(it.lineValue) || 0), 0);

  const renderDateField = (
    label: string,
    field:
      | 'bookingDate'
      | 'estReadyDate'
      | 'actReadyDate'
      | 'pickupDate'
      | 'eta'
      | 'inhouseDate',
    value: string,
    highlightWarn = false
  ) => (
    <div>
      <label
        htmlFor={`rp-${field}`}
        className={`block text-[11px] font-semibold mb-1 ${
          highlightWarn ? 'text-orange-700' : 'text-slate-600'
        }`}
      >
        {label}
      </label>
      <input
        id={`rp-${field}`}
        type="date"
        value={value || ''}
        onChange={(e) =>
          onUpdateField(
            panel.entityType,
            panel.entityName,
            field,
            e.target.value,
            panel.season,
            panel.buyer
          )
        }
        className={`w-full min-h-[34px] rounded-xl px-2.5 py-1.5 font-mono text-xs ${
          highlightWarn
            ? 'border border-orange-400 ring-2 ring-orange-300/60 bg-orange-50/70 focus:outline-none'
            : 'mac-input'
        }`}
      />
    </div>
  );

  const renderFileBox = (
    fieldName: 'ttFileName' | 'packingListName',
    fileName: string,
    btnLabel: string,
    inputRef: React.RefObject<HTMLInputElement | null>,
    accept: string
  ) => (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            onUploadAttachment(
              panel.entityType,
              panel.entityName,
              fieldName,
              f,
              panel.season,
              panel.buyer
            );
          }
          e.target.value = '';
        }}
      />
      {fileName ? (
        <div className="flex items-center justify-between gap-2 p-2.5 rounded-2xl border border-slate-900/10 bg-white/85 shadow-xs">
          <button
            type="button"
            onClick={() =>
              onPreviewAttachment(
                panel.entityType,
                panel.entityName,
                fieldName,
                panel.season,
                panel.buyer
              )
            }
            className="flex items-center gap-1.5 text-xs font-mono font-semibold text-[#0071e3] hover:underline truncate cursor-pointer"
          >
            <Paperclip className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{fileName}</span>
          </button>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="px-2.5 py-1 rounded-full mac-btn-glass text-[10px] font-semibold cursor-pointer"
            >
              Replace
            </button>
            <button
              type="button"
              aria-label={`Remove ${fileName}`}
              onClick={() =>
                onRemoveAttachment(
                  panel.entityType,
                  panel.entityName,
                  fieldName,
                  panel.season,
                  panel.buyer
                )
              }
              className="p-1.5 rounded-full text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-full py-3 px-3 rounded-2xl border-2 border-dashed border-slate-300/90 hover:border-[#0071e3] bg-white/65 hover:bg-white/90 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer transition-all"
        >
          <Upload className="w-3.5 h-3.5 text-[#0071e3]" />
          <span>{btnLabel}</span>
        </button>
      )}
    </>
  );

  return (
    <div
      className={
        isOpen
          ? 'fixed inset-0 z-40 flex justify-end p-2 lg:static lg:inset-auto lg:p-0 lg:z-20 lg:h-full shrink-0'
          : 'hidden lg:flex lg:w-0 lg:opacity-0 lg:-ml-2.5 lg:pointer-events-none shrink-0 overflow-hidden'
      }
    >
      {isOpen && (
        <button
          type="button"
          aria-label="Close detail panel backdrop"
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/35 lg:hidden cursor-pointer"
        />
      )}
      <aside
        aria-label="Supplier and Mill Detail Panel"
        className={`relative z-10 flex flex-col shrink-0 overflow-hidden h-full transition-[width,opacity] duration-[340ms] ease-[cubic-bezier(0.22,1.14,0.36,1)] ${
          isOpen
            ? 'w-full max-w-[426px] lg:w-[426px] opacity-100 liquid-glass-modal rounded-[20px]'
            : 'w-0 opacity-0 pointer-events-none border-0 shadow-none'
        }`}
      >
        {isOpen && profile && alerts && (
          <div className="drawer-spring-enter w-full lg:w-[426px] h-full flex flex-col">
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-900/8 flex items-center justify-between bg-white/45 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900 truncate">{panel.entityName}</h2>
                <span className="text-[11px] text-slate-500 shrink-0">
                  · {isMill ? 'Fabric Mill' : 'Trims Supplier'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                {panel.season && panel.buyer ? (
                  <>
                    <span className="font-semibold text-[#005bb5]">
                      {panel.season} · {panel.buyer}
                    </span>{' '}
                    · schedule, PI &amp; docs
                  </>
                ) : (
                  <>
                    {isMill ? 'Mill-level' : 'Supplier-level'} schedule, PI, documents &amp; invoice
                    analyzer
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              aria-label="Close detail panel"
              onClick={onClose}
              className="w-7 h-7 rounded-full flex items-center justify-center text-slate-500 mac-btn-glass hover:text-slate-900 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 4 Tabs — macOS Sliding Liquid Lens */}
          <div className="px-3.5 pt-3 shrink-0">
            <div
              role="tablist"
              aria-label="Entity Detail Sections"
              className="flex items-center gap-1 liquid-glass-track p-1 rounded-full"
            >
              {(
                [
                  ['inDate', 'In Date'],
                  ['pi', 'PI Section'],
                  ['docs', 'Docs'],
                  ['analyzer', 'PI Analyzer'],
                ] as [RightPanelTab, string][]
              ).map(([tabId, label]) => {
                const active = panel.activeTab === tabId;
                return (
                  <button
                    key={tabId}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onSwitchTab(tabId)}
                    className={`relative flex-1 py-1.5 text-[11px] font-semibold rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                      active ? 'text-slate-950' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="liquid-glass-lens absolute inset-0 rounded-full"
                      />
                    )}
                    <span className="relative z-10">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto thin-scroll p-4 text-xs">
            <div key={panel.activeTab} className="animate-fade-up">
                {panel.activeTab === 'inDate' && (
                  <div className="space-y-3.5">
                    {alerts.missingPickup && (
                      <div className="rounded-2xl bg-orange-50/90 border border-orange-300/80 p-3 flex items-start gap-2 text-xs text-orange-900">
                        <span className="w-2.5 h-2.5 rounded-full bg-orange-500 orange-dot-pulse mt-1 shrink-0" />
                        <div>
                          <strong>Missing Pick Up Date:</strong> Estimated Ready Date (
                          {fmtShortDate(profile.estReadyDate)}) has passed. Enter a Pick Up Date below
                          to clear this warning.
                        </div>
                      </div>
                    )}

                    {alerts.etaArrived && (
                      <div className="rounded-2xl bg-blue-50/90 border border-blue-300/80 p-3 space-y-2 text-xs text-blue-900">
                        <div>
                          <strong>ETA Arrived ({fmtShortDate(profile.eta)}):</strong> Check inbound
                          status and create store requisition.
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onQuickMakeReq(
                                panel.entityType,
                                panel.entityName,
                                panel.season,
                                panel.buyer
                              )
                            }
                            className="px-3 py-1 rounded-full mac-btn-primary text-[11px] font-semibold cursor-pointer"
                          >
                            Check &amp; Make Req
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onQuickMarkInhouse(
                                panel.entityType,
                                panel.entityName,
                                panel.season,
                                panel.buyer
                              )
                            }
                            className="px-3 py-1 rounded-full mac-btn-emerald text-[11px] font-semibold cursor-pointer"
                          >
                            Mark Inhouse
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-3 border-b border-slate-900/8">
                      <div>
                        <label
                          htmlFor="rp-entityName"
                          className="block text-[11px] font-semibold text-slate-600 mb-1"
                        >
                          {isMill ? 'Fabric Mill Name' : 'Supplier Name'}
                        </label>
                        <div className="flex items-center gap-1">
                          <input
                            id="rp-entityName"
                            type="text"
                            value={nameDraft}
                            onChange={(e) => setNameDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (
                                e.key === 'Enter' &&
                                onRenameEntity &&
                                nameDraft.trim() &&
                                nameDraft.trim() !== panel.entityName
                              ) {
                                onRenameEntity(panel.entityType, panel.entityName, nameDraft.trim());
                              }
                            }}
                            className="w-full min-h-[34px] rounded-xl px-2.5 py-1.5 text-xs font-semibold mac-input"
                          />
                          {onRenameEntity &&
                            nameDraft.trim() &&
                            nameDraft.trim() !== panel.entityName && (
                              <button
                                type="button"
                                onClick={() =>
                                  onRenameEntity(panel.entityType, panel.entityName, nameDraft.trim())
                                }
                                className="min-h-[34px] px-2.5 py-1.5 rounded-xl mac-btn-primary text-[11px] font-semibold cursor-pointer shrink-0"
                              >
                                Save
                              </button>
                            )}
                        </div>
                      </div>
                      <div>
                        <label
                          htmlFor="rp-itemLabel"
                          className="block text-[11px] font-semibold text-slate-600 mb-1"
                        >
                          Item / Category Label
                        </label>
                        <input
                          id="rp-itemLabel"
                          type="text"
                          value={profile.itemLabel}
                          onChange={(e) =>
                            onUpdateField(
                              panel.entityType,
                              panel.entityName,
                              'itemLabel',
                              e.target.value,
                              panel.season,
                              panel.buyer
                            )
                          }
                          placeholder={isMill ? 'e.g. Denim Fabric' : 'e.g. Label / Zipper'}
                          className="w-full min-h-[34px] rounded-xl px-2.5 py-1.5 text-xs mac-input"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {renderDateField('Booking Date', 'bookingDate', profile.bookingDate)}
                      {renderDateField('Estimated Ready Date', 'estReadyDate', profile.estReadyDate)}
                      {renderDateField('Actual Ready Date', 'actReadyDate', profile.actReadyDate)}
                      {renderDateField(
                        'Pick Up Date (Optional)',
                        'pickupDate',
                        profile.pickupDate,
                        alerts.missingPickup
                      )}
                      {renderDateField('ETA', 'eta', profile.eta)}
                      {renderDateField('Inhouse Date', 'inhouseDate', profile.inhouseDate)}
                    </div>

                    <label className="flex items-center gap-2 pt-1 text-xs font-medium text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(profile.reqMade)}
                        onChange={(e) =>
                          onUpdateField(
                            panel.entityType,
                            panel.entityName,
                            'reqMade',
                            e.target.checked,
                            panel.season,
                            panel.buyer
                          )
                        }
                        className="rounded text-[#0071e3] cursor-pointer"
                      />
                      <span>Store Requisition Made (Req Checked)</span>
                    </label>
                  </div>
                )}

                {panel.activeTab === 'pi' && (
                  <div className="space-y-3.5">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="rp-piNo"
                          className="block text-[11px] font-semibold text-slate-600 mb-1"
                        >
                          PI No.
                        </label>
                        <input
                          id="rp-piNo"
                          type="text"
                          value={profile.piNo}
                          onChange={(e) =>
                            onUpdateField(
                              panel.entityType,
                              panel.entityName,
                              'piNo',
                              e.target.value,
                              panel.season,
                              panel.buyer
                            )
                          }
                          className="w-full rounded-xl px-2.5 py-1.5 font-mono text-xs mac-input"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="rp-piValue"
                          className="block text-[11px] font-semibold text-slate-600 mb-1"
                        >
                          PI Value ($)
                        </label>
                        <input
                          id="rp-piValue"
                          type="number"
                          step="0.01"
                          value={profile.piValue}
                          onChange={(e) =>
                            onUpdateField(
                              panel.entityType,
                              panel.entityName,
                              'piValue',
                              parseFloat(e.target.value) || 0,
                              panel.season,
                              panel.buyer
                            )
                          }
                          className="w-full rounded-xl px-2.5 py-1.5 font-mono text-xs mac-input tabular-nums"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="rp-piStatus"
                          className="block text-[11px] font-semibold text-slate-600 mb-1"
                        >
                          PI Status
                        </label>
                        <select
                          id="rp-piStatus"
                          value={profile.piStatus}
                          onChange={(e) =>
                            onUpdateField(
                              panel.entityType,
                              panel.entityName,
                              'piStatus',
                              e.target.value as PiStatus,
                              panel.season,
                              panel.buyer
                            )
                          }
                          className="w-full rounded-xl px-2.5 py-1.5 text-xs mac-input cursor-pointer"
                        >
                          {PI_STATUSES.map((o) => (
                            <option key={o} value={o}>
                              {o}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor="rp-paymentStatus"
                          className="block text-[11px] font-semibold text-slate-600 mb-1"
                        >
                          Payment Status
                        </label>
                        <select
                          id="rp-paymentStatus"
                          value={profile.paymentStatus}
                          onChange={(e) =>
                            onUpdateField(
                              panel.entityType,
                              panel.entityName,
                              'paymentStatus',
                              e.target.value as PaymentStatus,
                              panel.season,
                              panel.buyer
                            )
                          }
                          className="w-full rounded-xl px-2.5 py-1.5 text-xs mac-input cursor-pointer"
                        >
                          {PAYMENT_STATUSES.map((o) => (
                            <option key={o} value={o}>
                              {o}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor="rp-piEbsStatus"
                          className="block text-[11px] font-semibold text-slate-600 mb-1"
                        >
                          PI EBS Entry
                        </label>
                        <select
                          id="rp-piEbsStatus"
                          value={profile.piEbsStatus}
                          onChange={(e) =>
                            onUpdateField(
                              panel.entityType,
                              panel.entityName,
                              'piEbsStatus',
                              e.target.value as PiEbsStatus,
                              panel.season,
                              panel.buyer
                            )
                          }
                          className="w-full rounded-xl px-2.5 py-1.5 text-xs mac-input cursor-pointer"
                        >
                          {EBS_STATUSES.map((o) => (
                            <option key={o} value={o}>
                              {o}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor="rp-piEbsRef"
                          className="block text-[11px] font-semibold text-slate-600 mb-1"
                        >
                          EBS Ref #
                        </label>
                        <input
                          id="rp-piEbsRef"
                          type="text"
                          value={profile.piEbsRef}
                          onChange={(e) =>
                            onUpdateField(
                              panel.entityType,
                              panel.entityName,
                              'piEbsRef',
                              e.target.value,
                              panel.season,
                              panel.buyer
                            )
                          }
                          className="w-full rounded-xl px-2.5 py-1.5 font-mono text-xs mac-input"
                        />
                      </div>
                    </div>

                    <div className="border-t border-slate-900/8 pt-3.5">
                      <div className="text-[11px] font-semibold text-slate-600 mb-2">
                        TT / RTGS / LC PDF Copy
                      </div>
                      {renderFileBox(
                        'ttFileName',
                        profile.ttFileName,
                        'Upload TT / RTGS / LC PDF',
                        ttInputRef,
                        '.pdf,image/*'
                      )}
                    </div>
                  </div>
                )}

                {panel.activeTab === 'docs' && (
                  <div className="space-y-3.5">
                    <div>
                      <label
                        htmlFor="rp-docsShared"
                        className="block text-[11px] font-semibold text-slate-600 mb-1"
                      >
                        Documents Shared
                      </label>
                      <select
                        id="rp-docsShared"
                        value={profile.docsShared}
                        onChange={(e) =>
                          onUpdateField(
                            panel.entityType,
                            panel.entityName,
                            'docsShared',
                            e.target.value as DocsSharedStatus,
                            panel.season,
                            panel.buyer
                          )
                        }
                        className="w-full rounded-xl px-2.5 py-1.5 text-xs mac-input cursor-pointer"
                      >
                        {DOCS_STATUSES.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="border-t border-slate-900/8 pt-3.5">
                      <div className="text-[11px] font-semibold text-slate-600 mb-2">
                        Packing List Upload
                      </div>
                      {renderFileBox(
                        'packingListName',
                        profile.packingListName,
                        'Upload Packing List (PDF / Excel / Image)',
                        pklInputRef,
                        '.pdf,.xlsx,.xls,.csv,image/*'
                      )}
                    </div>
                  </div>
                )}

                {panel.activeTab === 'analyzer' && (
                  <div className="space-y-3.5">
                    <input
                      ref={piFileInputRef}
                      type="file"
                      accept=".pdf,.xlsx,.xls,.csv,image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) onUploadPiFile(f);
                        e.target.value = '';
                      }}
                    />
                    <div className="rounded-2xl border-2 border-dashed border-blue-300/80 bg-blue-50/55 p-3.5 text-center space-y-2.5">
                      <p className="text-xs font-semibold text-slate-800">
                        Upload Proforma Invoice (Excel, CSV, PDF, Image)
                      </p>
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => piFileInputRef.current?.click()}
                          className="px-3.5 py-1.5 rounded-full mac-btn-primary text-[11px] font-semibold cursor-pointer"
                        >
                          Upload PI File
                        </button>
                        <button
                          type="button"
                          onClick={onLoadSamplePi}
                          className="px-3.5 py-1.5 rounded-full mac-btn-glass text-slate-800 text-[11px] font-semibold cursor-pointer"
                        >
                          Load Sample PI
                        </button>
                      </div>
                    </div>

                    {parsedPiItems.length > 0 ? (
                      <>
                        <div className="border border-slate-900/10 rounded-2xl overflow-hidden bg-white/90 shadow-xs">
                          <div className="px-3 py-2 bg-slate-100/80 border-b border-slate-200/80 flex items-center justify-between text-[11px] font-bold">
                            <span>Extracted PI Line Items ({parsedPiItems.length})</span>
                            <span className="font-mono text-emerald-700 tabular-nums">
                              Total: ${fmtNum(totalParsed)}
                            </span>
                          </div>
                          <div className="max-h-56 overflow-y-auto thin-scroll">
                            <table className="w-full text-[11px] border-collapse">
                              <thead className="bg-slate-50/90 text-slate-600">
                                <tr>
                                  <th className="p-2 text-left border-b">Code</th>
                                  <th className="p-2 text-left border-b">Color</th>
                                  <th className="p-2 text-right border-b">Unit $</th>
                                  <th className="p-2 text-right border-b">Qty</th>
                                  <th className="p-2 text-right border-b">Value $</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {parsedPiItems.map((it, idx) => (
                                  <tr key={`${it.itemCode}-${idx}`}>
                                    <td className="p-2 font-mono font-semibold">{it.itemCode}</td>
                                    <td className="p-2">{it.color}</td>
                                    <td className="p-2 text-right font-mono tabular-nums">
                                      {fmtNum(it.unitPrice)}
                                    </td>
                                    <td className="p-2 text-right font-mono tabular-nums">
                                      {fmtNum(it.qty)}
                                    </td>
                                    <td className="p-2 text-right font-mono font-bold text-emerald-700 tabular-nums">
                                      ${fmtNum(it.lineValue)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={onSyncParsedPi}
                          className="w-full py-2.5 rounded-full mac-btn-emerald text-xs font-bold cursor-pointer"
                        >
                          Sync PI Total (${fmtNum(totalParsed)}) &amp; Matching Rows
                        </button>
                      </>
                    ) : (
                      <p className="text-[11px] text-slate-500 text-center py-4">
                        Upload a PI or click <strong>Load Sample PI</strong> to extract Item Code,
                        Color, Unit Price, Quantity, Line Value &amp; Total Amount.
                      </p>
                    )}
                  </div>
                )}
            </div>
          </div>
        </div>
        )}
      </aside>
    </div>
  );
};
