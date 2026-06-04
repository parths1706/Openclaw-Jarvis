import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Plus, Search, HelpCircle, Check, Filter, Trash2, X, Upload, FileText, Brain, List, CheckSquare, Zap, CheckCircle, Edit2, Loader2, File } from 'lucide-react';

const Training = () => {
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [scopeFilter, setScopeFilter] = useState('All');
  const [filterAssistant, setFilterAssistant] = useState('all');
  const [editingRuleId, setEditingRuleId] = useState(null);
  
  const [totalRulesDb, setTotalRulesDb] = useState(0);
  const [assistantCountDb, setAssistantCountDb] = useState(0);
  const [selectedRuleIds, setSelectedRuleIds] = useState([]);
  const [bulkMode, setBulkMode] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [bulkDeleteSuccessMsg, setBulkDeleteSuccessMsg] = useState('');
  const [assistants, setAssistants] = useState([]);

  // Restore filter settings from localStorage
  useEffect(() => {
    try {
      const savedAss = localStorage.getItem('training_filter_assistant');
      if (savedAss) setFilterAssistant(savedAss);
      const savedScope = localStorage.getItem('training_filter_scope');
      if (savedScope) setScopeFilter(savedScope);
    } catch (e) {}
  }, []);

  const handleSetFilterAssistant = (val) => {
    setFilterAssistant(val);
    try {
      localStorage.setItem('training_filter_assistant', val);
    } catch (e) {}
  };

  const handleSetScopeFilter = (val) => {
    setScopeFilter(val);
    try {
      localStorage.setItem('training_filter_scope', val);
    } catch (e) {}
  };

  // Modal and Tab State variables
  const [showModal, setShowModal] = useState(false);
  const [activeTab, setActiveTab] = useState('document'); // 'document' | 'manual'
  const [uploadStep, setUploadStep] = useState(1); // 1, 2, 3
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadAssistantId, setUploadAssistantId] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [extractedRules, setExtractedRules] = useState([]);
  const [savingRules, setSavingRules] = useState(false);
  const [savedCount, setSavedCount] = useState(0);
  const [manualForm, setManualForm] = useState({
    skill_name: '',
    description: '',
    scope: 'Global',
    assistant_id: '',
    status: 'Confirmed'
  });
  const [manualErrors, setManualErrors] = useState({});
  const [deployingManual, setDeployingManual] = useState(false);
  const [deploySuccess, setDeploySuccess] = useState(false);

  // Fetch rules from backend
  const fetchRules = async () => {
    try {
      const res = await fetch('http://localhost:5000/api/training?assistant_id=all');
      const json = await res.json();
      if (json.success) {
        setRules(json.data || []);
      }
    } catch (err) {
      console.error("Failed to load training rules:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRules();
    
    const fetchAssistants = async () => {
      try {
        const res = await fetch('http://localhost:5000/api/assistants');
        const json = await res.json();
        if (json.success) {
          setAssistants(json.data || []);
        }
      } catch (err) {
        console.error("Failed to fetch assistants:", err);
      }
    };
    fetchAssistants();
    
    // Fetch global stats for total rules summary
    const fetchGlobalStats = async () => {
      try {
        const res = await fetch('http://localhost:5000/api/dashboard/stats');
        const json = await res.json();
        if (json.success) {
          setTotalRulesDb(Number(json.training_rules_count) || 0);
          setAssistantCountDb(json.assistants ? json.assistants.length : 0);
        }
      } catch (err) {
        console.error("Failed to load global rules stats:", err);
      }
    };
    fetchGlobalStats();
  }, []);

  // Modal reset logic
  const handleCloseModal = () => {
    setShowModal(false);
    setActiveTab('document');
    setUploadStep(1);
    setUploadFile(null);
    setUploadAssistantId('');
    setExtracting(false);
    setExtractedRules([]);
    setSavingRules(false);
    setSavedCount(0);
    setManualForm({
      skill_name: '',
      description: '',
      scope: 'Global',
      assistant_id: '',
      status: 'Confirmed'
    });
    setManualErrors({});
    setDeployingManual(false);
    setDeploySuccess(false);
    setEditingRuleId(null);
  };

  const handleOpenModal = () => {
    setActiveTab('document');
    setUploadStep(1);
    setUploadFile(null);
    setUploadAssistantId('');
    setExtracting(false);
    setExtractedRules([]);
    setSavingRules(false);
    setSavedCount(0);
    setManualForm({
      skill_name: '',
      description: '',
      scope: 'Global',
      assistant_id: '',
      status: 'Confirmed'
    });
    setManualErrors({});
    setDeployingManual(false);
    setDeploySuccess(false);
    setShowModal(true);
  };

  // Drag and drop handlers
  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      const validTypes = ['application/pdf', 'text/csv', 'text/plain'];
      const fileExt = file.name.split('.').pop().toLowerCase();
      if (validTypes.includes(file.type) || ['csv', 'pdf', 'txt'].includes(fileExt)) {
        setUploadFile(file);
      }
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setUploadFile(e.target.files[0]);
    }
  };

  const handleRemoveFile = (e) => {
    e.stopPropagation();
    setUploadFile(null);
  };

  const handleExtract = async () => {
    if (!uploadFile) return;
    setExtracting(true);
    setExtractedRules([]);

    try {
      const formData = new FormData();
      formData.append('document', uploadFile);
      formData.append('assistant_id', uploadAssistantId);

      const res = await fetch('http://localhost:5000/api/upload/extract-rules', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setExtractedRules(data.data || []);
        setUploadStep(2);
      } else {
        alert(data.message || 'Failed to extract rules.');
      }
    } catch (err) {
      console.error(err);
      alert('Network error occurred during extraction.');
    } finally {
      setExtracting(false);
    }
  };

  const handleSaveRules = async () => {
    const selectedRules = extractedRules.filter(r => r.selected);
    if (selectedRules.length === 0) {
      alert('Please select at least one rule to save.');
      return;
    }
    setSavingRules(true);

    try {
      const res = await fetch('http://localhost:5000/api/upload/save-rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rules: selectedRules })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSavedCount(data.saved_count || selectedRules.length);
        fetchRules();
        setUploadStep(3);
      } else {
        alert(data.message || 'Failed to save rules.');
      }
    } catch (err) {
      console.error(err);
      alert('Network error occurred while saving rules.');
    } finally {
      setSavingRules(false);
    }
  };

  const toggleRuleSelected = (previewId) => {
    setExtractedRules(prev => prev.map(r => r.preview_id === previewId ? { ...r, selected: !r.selected } : r));
  };

  // Manual Rule Deployment
  const handleDeployManual = async (e) => {
    e.preventDefault();
    const errors = {};
    if (!manualForm.skill_name.trim()) {
      errors.skill_name = 'Rule / Skill Name is required.';
    }
    if (!manualForm.description.trim()) {
      errors.description = 'Rule Description is required.';
    } else if (manualForm.description.trim().length < 10) {
      errors.description = 'Description must be at least 10 characters.';
    }

    if (Object.keys(errors).length > 0) {
      setManualErrors(errors);
      return;
    }

    setManualErrors({});
    setDeployingManual(true);

    try {
      const isEdit = editingRuleId !== null;
      const url = isEdit 
        ? `http://localhost:5000/api/training/${editingRuleId}`
        : 'http://localhost:5000/api/training';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          skill_name: manualForm.skill_name,
          description: manualForm.description,
          scope: manualForm.scope,
          status: manualForm.status,
          assistant_id: manualForm.assistant_id === '' ? null : parseInt(manualForm.assistant_id)
        })
      });
      const json = await res.json();
      if (json.success) {
        setDeploySuccess(true);
        fetchRules();
        if (isEdit) {
          alert("Rule updated successfully");
          handleCloseModal();
        } else {
          setManualForm({
            skill_name: '',
            description: '',
            scope: 'Global',
            assistant_id: '',
            status: 'Confirmed'
          });
          setTimeout(() => {
            setDeploySuccess(false);
          }, 2000);
        }
      } else {
        alert(json.message || 'Failed to deploy rule.');
      }
    } catch (err) {
      console.error("Failed to create rule:", err);
      alert('Network error occurred while deploying rule.');
    } finally {
      setDeployingManual(false);
    }
  };

  const handleEditRule = (rule) => {
    setEditingRuleId(rule.id);
    setManualForm({
      skill_name: rule.skill_name || '',
      description: rule.description || '',
      scope: rule.scope || 'Global',
      assistant_id: rule.assistant_id?.toString() || '',
      status: rule.status || 'Confirmed'
    });
    setActiveTab('manual');
    setShowModal(true);
  };

  // Delete rule
  const handleDeleteRule = async (id) => {
    if (!confirm("Are you sure you want to delete this training rule?")) return;
    try {
      const res = await fetch(`http://localhost:5000/api/training/${id}`, {
        method: 'DELETE'
      });
      const json = await res.json();
      if (json.success) {
        setRules(prev => prev.filter(rule => rule.id !== id));
      }
    } catch (err) {
      console.error("Failed to delete rule:", err);
    }
  };

  const handleBulkDelete = async () => {
    const count = selectedRuleIds.length;
    for (const id of selectedRuleIds) {
      try {
        await fetch(`http://localhost:5000/api/training/${id}`, { method: 'DELETE' });
      } catch (err) {
        console.error(`Failed to delete rule ${id}:`, err);
      }
    }
    setSelectedRuleIds([]);
    setBulkMode(false);
    setConfirmBulkDelete(false);
    fetchRules();
    setBulkDeleteSuccessMsg(`${count} rules deleted`);
    setTimeout(() => {
      setBulkDeleteSuccessMsg('');
    }, 2000);
  };

  // Filtering logic
  const filteredRules = rules.filter((rule) => {
    const matchesSearch =
      (rule.skill_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (rule.description || '').toLowerCase().includes(searchQuery.toLowerCase());

    const matchesScope =
      scopeFilter === 'All' || (rule.scope || '').toLowerCase() === scopeFilter.toLowerCase();

    const matchesAssistant =
      filterAssistant === 'all' ||
      (rule.assistant_id === null || rule.assistant_id === parseInt(filterAssistant));

    return matchesSearch && matchesScope && matchesAssistant;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-[#F1F5F9] animate-fade-in">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#7C3AED] mx-auto mb-4"></div>
          <p className="text-[#94A3B8] text-sm font-medium">Syncing training rules database...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-customBorder/40">
        <div>
          <h2 className="text-xl font-bold text-primary tracking-wide text-left">Training & Rules</h2>
          <p className="text-xs text-secondary mt-1 text-left">Manage rules, context constraints, and business logic for all active assistants.</p>
        </div>
      </div>

      {/* --- CONDITIONAL MODAL RENDER --- */}
      {showModal && createPortal(
        <div 
          onClick={handleCloseModal}
          className="fixed inset-0 bg-black/70 z-[1000] flex items-center justify-center p-4 animate-fade-in"
        >
          <div 
            className="bg-card border border-customBorder rounded-[14px] w-[680px] max-h-[90vh] overflow-y-auto p-8 shadow-2xl flex flex-col text-left relative"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex justify-between items-start pb-4 border-b border-customBorder">
              <div>
                <h3 className="text-lg font-bold text-primary">Add Training Rule</h3>
                <p className="text-xs text-secondary mt-1">Choose how to add rules — upload a document or add manually</p>
              </div>
              <button 
                onClick={handleCloseModal}
                className="text-secondary hover:text-primary transition-colors cursor-pointer p-1"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-customBorder mt-4">
              <button 
                onClick={() => setActiveTab('document')}
                className={`py-2.5 px-4 text-sm font-semibold transition-all cursor-pointer ${
                  activeTab === 'document' 
                    ? 'border-b-2 border-purple-accent text-primary' 
                    : 'text-secondary hover:text-primary'
                }`}
              >
                📄 From Document
              </button>
              <button 
                onClick={() => setActiveTab('manual')}
                className={`py-2.5 px-4 text-sm font-semibold transition-all cursor-pointer ${
                  activeTab === 'manual' 
                    ? 'border-b-2 border-purple-accent text-primary' 
                    : 'text-secondary hover:text-primary'
                }`}
              >
                ✏️ Manual Entry
              </button>
            </div>

            {/* Modal Body */}
            <div className="mt-6 flex-1">
              {activeTab === 'document' ? (
                <div className="space-y-6">
                  {/* Step Indicator */}
                  <div className="flex items-center justify-between px-4 pb-4 border-b border-customBorder/40">
                    <div className="flex items-center">
                      <span className={`h-6 w-6 rounded-full flex items-center justify-center text-xs font-bold font-mono ${
                        uploadStep === 1 
                          ? 'bg-purple-accent text-white shadow-lg' 
                          : 'bg-hover text-secondary'
                      }`}>1</span>
                      <span className={`text-xs font-bold ml-2 ${uploadStep === 1 ? 'text-primary' : 'text-secondary'}`}>Rule Meta</span>
                    </div>
                    <div className="flex-1 h-[1px] bg-customBorder mx-4"></div>
                    <div className="flex items-center">
                      <span className={`h-6 w-6 rounded-full flex items-center justify-center text-xs font-bold font-mono ${
                        uploadStep === 2 
                          ? 'bg-purple-accent text-white shadow-lg' 
                          : 'bg-hover text-secondary'
                      }`}>2</span>
                      <span className={`text-xs font-bold ml-2 ${uploadStep === 2 ? 'text-primary' : 'text-secondary'}`}>Define Skill</span>
                    </div>
                    <div className="flex-1 h-[1px] bg-customBorder mx-4"></div>
                    <div className="flex items-center">
                      <span className={`h-6 w-6 rounded-full flex items-center justify-center text-xs font-bold font-mono ${
                        uploadStep === 3 
                          ? 'bg-purple-accent text-white shadow-lg' 
                          : 'bg-hover text-secondary'
                      }`}>3</span>
                      <span className={`text-xs font-bold ml-2 ${uploadStep === 3 ? 'text-primary' : 'text-secondary'}`}>Review</span>
                    </div>
                  </div>

                  {/* Step 1 View: Upload */}
                  {uploadStep === 1 && (
                    <div className="space-y-6">
                      <div 
                        onDragOver={handleDragOver}
                        onDrop={handleDrop}
                        onClick={() => document.getElementById('modal-file-upload').click()}
                        className="border-2 border-dashed border-customBorder/60 hover:border-purple-accent/60 bg-input/20 hover:bg-purple-accent/5 rounded-2xl p-8 text-center transition-all cursor-pointer group flex flex-col items-center justify-center gap-3"
                      >
                        <div className="h-10 w-10 rounded-full bg-purple-accent/10 flex items-center justify-center group-hover:scale-110 transition-transform duration-200">
                          <Upload className="h-5 w-5 text-purple-light" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-primary">Drag & drop your policy document here</p>
                          <p className="text-[10px] text-muted mt-1">or click to browse local files (PDF, TXT, DOCX)</p>
                        </div>
                        {uploadFile && (
                          <div className="mt-2 text-xs font-medium text-purple-light flex items-center gap-1.5 px-3 py-1 rounded bg-purple-accent/10 border border-purple-accent/20">
                            <File className="h-3.5 w-3.5" />
                            {uploadFile.name} ({(uploadFile.size / 1024).toFixed(1)} KB)
                          </div>
                        )}
                        <input 
                          id="modal-file-upload"
                          type="file"
                          accept=".pdf,.txt,.docx"
                          className="hidden"
                          onChange={handleFileChange}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-secondary uppercase">Target Assistant ID (Optional)</label>
                        <input 
                          type="text" 
                          placeholder="e.g. asst_4917409184"
                          value={uploadAssistantId}
                          onChange={(e) => setUploadAssistantId(e.target.value)}
                          className="w-full bg-input border border-customBorder rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-purple-accent"
                        />
                      </div>

                      <button 
                        onClick={handleExtract}
                        disabled={!uploadFile || extracting}
                        className="w-full bg-gradient-accent text-white text-xs font-semibold py-2.5 px-4 rounded-lg hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer border-none"
                      >
                        {extracting ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Extracting rules with Gemini...
                          </>
                        ) : 'Extract Rules with Gemini →'}
                      </button>
                    </div>
                  )}

                  {/* Step 2 View: Review */}
                  {uploadStep === 2 && (
                    <div className="space-y-4">
                      <div>
                        <h4 className="text-sm font-bold text-primary">Gemini found {extractedRules.length} rules in {uploadFile?.name}</h4>
                        <p className="text-[12px] text-secondary mt-1">Review and deselect any rules you don't want to save</p>
                      </div>

                      <div className="max-h-[320px] overflow-y-auto space-y-2 pr-1 border border-customBorder/60 rounded-xl p-3 bg-input/50">
                        {extractedRules.map((rule) => {
                          const isSelected = rule.selected;
                          return (
                            <div 
                              key={rule.preview_id}
                              onClick={() => toggleRuleSelected(rule.preview_id)}
                              className={`p-3 rounded-lg border text-left cursor-pointer transition-all ${
                                isSelected 
                                  ? 'bg-purple-accent/5 border-purple-accent/40 shadow-sm' 
                                  : 'bg-input border-customBorder/60 hover:bg-hover opacity-70'
                              }`}
                            >
                              <div className="flex items-start gap-2.5">
                                <div className={`mt-0.5 h-3.5 w-3.5 rounded border flex items-center justify-center transition-colors ${
                                  isSelected ? 'bg-purple-accent border-purple-accent text-white' : 'border-customBorder'
                                }`}>
                                  {isSelected && <Check size={10} />}
                                </div>
                                <div className="space-y-1">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <h5 className={`text-xs font-bold ${isSelected ? 'text-primary' : 'text-secondary'}`}>{rule.skill_name}</h5>
                                    <span className="text-[9px] uppercase px-1.5 py-0.2 rounded border bg-purple-accent/10 border-purple-accent/20 text-purple-light">{rule.scope}</span>
                                  </div>
                                  <p className="text-[10px] text-secondary leading-relaxed font-medium">{rule.description}</p>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex justify-between items-center text-xs text-secondary">
                        <span>{extractedRules.filter(r => r.selected).length} of {extractedRules.length} rules selected</span>
                      </div>

                      <div className="flex gap-4 pt-2">
                        <button 
                          onClick={() => setUploadStep(1)}
                          className="px-4 py-2.5 border border-customBorder hover:bg-hover text-secondary hover:text-primary text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                        >
                          ← Back
                        </button>
                        <button 
                          onClick={handleSaveRules}
                          disabled={savingRules || extractedRules.filter(r => r.selected).length === 0}
                          className="flex-1 bg-[#059669] hover:bg-[#047857] disabled:bg-[#475569]/50 disabled:cursor-not-allowed text-white text-xs font-semibold py-2.5 px-4 rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-md"
                        >
                          {savingRules ? 'Saving...' : `Save ${extractedRules.filter(r => r.selected).length} Rules →`}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* Tab 2 View: Manual Entry Form */
                <form 
                  onSubmit={handleDeployManual}
                  onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }}
                  className="space-y-4"
                >
                  {/* Success Banner */}
                  {deploySuccess && (
                    <div className="bg-[#059669]/10 border border-[#059669] text-[#059669] rounded-lg p-3 text-xs font-semibold flex items-center gap-2 animate-fade-in">
                      ✓ Rule deployed successfully!
                    </div>
                  )}

                  {/* Rule Name */}
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-secondary uppercase">Rule / Skill Name</label>
                    <input 
                      type="text" 
                      placeholder="e.g. vertriest_hr_overtime_policy"
                      value={manualForm.skill_name}
                      onChange={(e) => setManualForm({ ...manualForm, skill_name: e.target.value.replace(/\s+/g, '_').toLowerCase() })}
                      className="w-full bg-input border border-customBorder rounded-lg px-4 py-2.5 text-xs text-primary placeholder-muted focus:outline-none focus:border-purple-accent transition-colors"
                    />
                    <p className="text-[11px] text-muted">Use snake_case. This is the identifier stored in the database.</p>
                    {manualErrors.skill_name && (
                      <p className="text-xs text-red-400 font-semibold">{manualErrors.skill_name}</p>
                    )}
                  </div>

                  {/* Description */}
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-secondary uppercase">Rule Description</label>
                    <textarea 
                      placeholder="Describe the rule clearly. Example: All overtime above 8 hours must be approved by the department manager before submission."
                      value={manualForm.description}
                      onChange={(e) => setManualForm({ ...manualForm, description: e.target.value })}
                      className="w-full bg-input border border-customBorder rounded-lg px-4 py-2.5 text-xs text-primary placeholder-muted focus:outline-none focus:border-purple-accent transition-colors"
                    />
                    <p className="text-[11px] text-muted">Write in clear, complete sentences. The AI uses this exact text.</p>
                    {manualErrors.description && (
                      <p className="text-xs text-red-400 font-semibold">{manualErrors.description}</p>
                    )}
                  </div>

                  {/* Scope & Assign To Assistant */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-secondary uppercase">Scope</label>
                      <select 
                        value={manualForm.scope}
                        onChange={(e) => setManualForm({ ...manualForm, scope: e.target.value })}
                        className="w-full bg-input border border-customBorder rounded-lg px-4 py-2.5 text-xs text-primary focus:outline-none focus:border-purple-accent transition-colors cursor-pointer"
                      >
                        <option value="Global">Global</option>
                        <option value="HR">HR</option>
                        <option value="Accounting">Accounting</option>
                        <option value="Sales">Sales</option>
                        <option value="Legal">Legal</option>
                        <option value="Operations">Operations</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-secondary uppercase">Assign to Assistant</label>
                      <select 
                        value={manualForm.assistant_id}
                        onChange={(e) => setManualForm({ ...manualForm, assistant_id: e.target.value })}
                        className="w-full bg-input border border-customBorder rounded-lg px-4 py-2.5 text-xs text-primary focus:outline-none focus:border-purple-accent transition-colors cursor-pointer"
                      >
                        <option value="">Global (All Assistants)</option>
                        <option value="1">Friday — HR Coordinator</option>
                        <option value="2">Neo — Accountancy</option>
                      </select>
                    </div>
                  </div>

                  {/* Status pills */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-secondary uppercase">Status</label>
                    <div className="flex gap-3">
                      <div 
                        onClick={() => setManualForm({ ...manualForm, status: 'Confirmed' })}
                        className={`flex items-center gap-1.5 border px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all ${
                          manualForm.status === 'Confirmed' 
                            ? 'border-[#059669] text-[#059669] bg-[#059669]/5' 
                            : 'border-customBorder text-secondary bg-transparent'
                        }`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${manualForm.status === 'Confirmed' ? 'bg-[#059669]' : 'bg-secondary'}`}></span>
                        Confirmed
                      </div>
                      <div 
                        onClick={() => setManualForm({ ...manualForm, status: 'Pending' })}
                        className={`flex items-center gap-1.5 border px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all ${
                          manualForm.status === 'Pending' 
                            ? 'border-[#F59E0B] text-[#F59E0B] bg-[#F59E0B]/5' 
                            : 'border-customBorder text-secondary bg-transparent'
                        }`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${manualForm.status === 'Pending' ? 'bg-[#F59E0B]' : 'bg-secondary'}`}></span>
                        Pending
                      </div>
                    </div>
                  </div>

                  {/* Deploy Button */}
                  <button
                    type="submit"
                    disabled={deployingManual}
                    className="w-full bg-[#7C3AED] hover:bg-[#8B5CF6] disabled:bg-[#475569]/50 text-white text-xs font-semibold py-3 px-4 rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-md mt-4"
                  >
                    {deployingManual ? 'Deploying...' : (editingRuleId ? "Update Rule" : "Deploy Rule")}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Search & Actions Panel */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-customBorder/40 gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted" />
          <input
            type="text"
            placeholder="Search training rules (e.g. Leave, Sick, Neo)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full border rounded-lg pl-9 pr-4 py-2 text-xs focus:outline-none"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-default)',
              color: 'var(--text-primary)'
            }}
          />
        </div>
        
        <div className="flex items-center gap-2">
          {bulkMode ? (
            <>
              {selectedRuleIds.length > 0 && (
                <button
                  onClick={() => setConfirmBulkDelete(true)}
                  className="bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold py-2 px-3.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Trash2 size={13} />
                  Delete Selected ({selectedRuleIds.length})
                </button>
              )}
              <button
                onClick={() => {
                  setBulkMode(false);
                  setSelectedRuleIds([]);
                  setConfirmBulkDelete(false);
                }}
                className="bg-transparent border border-customBorder hover:bg-hover text-secondary hover:text-white text-xs font-bold py-2 px-3.5 rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              onClick={() => setBulkMode(true)}
              className="flex items-center bg-transparent border border-customBorder hover:bg-hover text-secondary hover:text-white text-xs font-semibold px-3 py-2 rounded-lg transition-all cursor-pointer gap-1.5"
            >
              <CheckSquare className="h-3.5 w-3.5" />
              Select
            </button>
          )}

          <button
            onClick={handleOpenModal}
            className="btn btn-primary"
            style={{ padding: '8.5px 14px' }}
          >
            <Plus className="h-4 w-4" />
            Add Rule
          </button>
        </div>
      </div>

      {/* Assistant Filter Pills & Stats Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 py-2.5 border-b border-customBorder/20">
        <div className="flex gap-2 p-1 bg-input/40 rounded-lg border border-customBorder/50 w-fit">
          <button
            onClick={() => handleSetFilterAssistant('all')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              filterAssistant === 'all' 
                ? 'bg-purple-accent text-white shadow' 
                : 'text-secondary hover:text-primary'
            }`}
          >
            All Rules
          </button>
          {assistants.map(ast => (
            <button
              key={ast.id}
              onClick={() => handleSetFilterAssistant(ast.id.toString())}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                filterAssistant === ast.id.toString()
                  ? 'bg-purple-accent/15 border border-purple-accent/30 text-purple-light' 
                  : 'text-secondary hover:text-primary'
              }`}
            >
              <div 
                className="h-4 w-4 rounded-full flex items-center justify-center text-white font-bold font-mono text-[8px]"
                style={{ backgroundColor: ast.avatar_color }}
              >
                {ast.avatar_letter || ast.assistant_name?.[0]?.toUpperCase()}
              </div>
              <span>{ast.assistant_name}</span>
            </button>
          ))}
        </div>
        
        <div className="flex items-center gap-4 text-xs text-secondary font-medium">
          <div>
            Showing <span className="text-primary font-bold">{filteredRules.length}</span> of <span className="text-primary font-bold">{rules.length}</span> rules
          </div>
          <div className="h-3 w-px bg-customBorder/60" />
          <div className="text-[11px]">
            DB Total: <span className="text-primary font-bold">{totalRulesDb}</span> rules across <span className="text-primary font-bold">{assistantCountDb}</span> assistants
          </div>
        </div>
      </div>

      {bulkDeleteSuccessMsg && (
        <div 
          style={{
            backgroundColor: 'rgba(5, 150, 105, 0.08)',
            border: '0.5px solid #059669',
            color: '#059669',
            borderRadius: '8px',
            padding: '0.75rem 1rem',
            marginBottom: '1rem'
          }} 
          className="text-left font-semibold text-xs animate-fade-in"
        >
          ✓ {bulkDeleteSuccessMsg}
        </div>
      )}

      {/* Inline confirm bulk delete */}
      {confirmBulkDelete && (
        <div 
          style={{
            backgroundColor: 'rgba(220, 38, 38, 0.08)',
            border: '0.5px solid #DC2626',
            borderRadius: '8px',
            padding: '0.875rem',
            marginBottom: '1rem'
          }}
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-left animate-fade-in"
        >
          <span style={{ color: '#FCA5A5', fontSize: '13px' }} className="font-medium">
            Delete {selectedRuleIds.length} rules permanently? This cannot be undone.
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleBulkDelete}
              className="bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold py-1.5 px-3 rounded-lg cursor-pointer"
            >
              Yes, Delete All
            </button>
            <button
              onClick={() => setConfirmBulkDelete(false)}
              className="bg-transparent border border-customBorder hover:bg-hover text-secondary hover:text-white text-xs font-semibold py-1.5 px-3 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Rules Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredRules.length > 0 ? (
          filteredRules.map((rule) => {
            const isSelected = selectedRuleIds.includes(rule.id);
            return (
              <div
                key={rule.id}
                onClick={bulkMode ? () => {
                  setSelectedRuleIds(prev =>
                    prev.includes(rule.id)
                      ? prev.filter(id => id !== rule.id)
                      : [...prev, rule.id]
                  );
                } : undefined}
                className="bg-card border border-customBorder rounded-xl p-5 hover:border-purple-accent/30 transition-all duration-300 shadow-md flex flex-col justify-between group relative"
                style={{
                  cursor: bulkMode ? 'pointer' : 'default',
                  position: 'relative',
                  borderColor: (bulkMode && isSelected) ? '#7C3AED' : undefined,
                  backgroundColor: (bulkMode && isSelected) ? 'rgba(124, 58, 237, 0.05)' : undefined
                }}
              >
                {bulkMode && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '10px',
                      left: '10px',
                      width: '18px',
                      height: '18px',
                      borderRadius: '50%',
                      border: isSelected ? '1.5px solid var(--accent)' : '1.5px solid var(--border-strong)',
                      backgroundColor: isSelected ? 'var(--accent)' : 'transparent',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'white',
                      fontWeight: 'bold',
                      fontSize: '11px',
                      zIndex: 10
                    }}
                  >
                    {isSelected && <Check size={12} />}
                  </div>
                )}
                <div className={`space-y-3 ${bulkMode ? 'pl-4' : ''}`}>
                {/* Header */}
                <div className="flex items-start justify-between">
                  <span className="text-[10px] font-mono text-secondary font-semibold">{rule.rule_id}</span>
                  <div className="flex gap-1.5 items-center">
                    <span
                      className="text-[9px] font-bold px-2 py-0.5 rounded-full select-none uppercase border"
                      style={{
                        color: rule.scope === 'HR' ? 'var(--accent-purple-light)' : 'var(--info)',
                        backgroundColor: rule.scope === 'HR' ? 'var(--accent-soft)' : 'var(--info-soft)',
                        borderColor: rule.scope === 'HR' ? 'var(--border-accent)' : 'rgba(59,130,246,0.25)'
                      }}
                    >
                      {rule.scope}
                    </span>
                    <span
                      className={`text-[9px] font-bold px-2 py-0.5 rounded-full select-none uppercase ${
                        rule.assistant_name === 'Friday'
                          ? 'bg-[#059669]/15 border border-[#059669]/25 text-[#059669]'
                          : rule.assistant_name === 'Neo'
                          ? 'bg-[#7C3AED]/15 border border-[#7C3AED]/25 text-[#7C3AED]'
                          : 'bg-[#3B82F6]/15 border border-[#3B82F6]/25 text-[#3B82F6]'
                      }`}
                    >
                      {rule.assistant_name || 'Global'}
                    </span>
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-success/10 border border-success/25 text-success select-none uppercase">
                      {rule.status}
                    </span>
                    
                    {/* Edit button */}
                    <button 
                      onClick={() => handleEditRule(rule)}
                      className="text-muted hover:text-[#7C3AED] p-1 rounded transition-colors cursor-pointer"
                      title="Edit Rule"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    {/* Delete button */}
                    <button 
                      onClick={() => handleDeleteRule(rule.id)}
                      className="text-muted hover:text-red-400 p-1 rounded transition-colors cursor-pointer"
                      title="Delete Rule"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Name */}
                <h4 className="text-sm font-bold text-purple-light group-hover:text-primary transition-colors duration-200">
                  {rule.skill_name}
                </h4>

                {/* Description */}
                <p className="text-xs text-secondary leading-relaxed font-medium">
                  {rule.description}
                </p>
              </div>

              {/* Bottom Actions */}
              <div className="mt-4 pt-3 border-t border-customBorder/30 flex items-center justify-between text-[10px] text-muted">
                <span className="flex items-center font-medium">
                  <Check className="h-3.5 w-3.5 text-success mr-1 shrink-0" />
                  Active in runtime
                </span>
              </div>
            </div>
          );
        })
        ) : (
          <div className="col-span-full bg-card border border-dashed border-customBorder rounded-xl p-10 text-center select-none">
            <BookOpen className="mx-auto h-8 w-8 text-muted mb-2" />
            <p className="text-sm text-secondary font-medium">No rules match your search query.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Training;
