import React, { useState, useEffect } from 'react';
import { 
  Zap, 
  FileCheck, 
  Database, 
  FileText, 
  Table2, 
  Search, 
  BookOpen, 
  Shield, 
  Calculator, 
  Calendar, 
  Clock, 
  Loader2, 
  Plus, 
  X,
  Check,
  Pencil,
  Trash2
} from 'lucide-react';

const iconMap = {
  FileCheck: FileCheck,
  Database: Database,
  FileText: FileText,
  Table: Table2,
  Search: Search,
  BookOpen: BookOpen,
  Shield: Shield,
  Calculator: Calculator,
  Calendar: Calendar,
  Clock: Clock,
  Zap: Zap
};

const categoryColors = {
  HR: '#059669',
  Accounting: '#3B82F6',
  General: '#7C3AED',
  Legal: '#F59E0B',
  Operations: '#DC2626',
  Custom: '#0891B2'
};

const executionTypeColors = {
  manual: 'bg-input text-secondary border border-customBorder',
  openclaw: 'bg-purple-accent/15 text-purple-light border border-purple-accent/30',
  api_call: 'bg-info/15 text-info border border-info/30',
  webhook: 'bg-warning/15 text-warning border border-warning/30'
};

export default function Skills() {
  const [skills, setSkills] = useState([]);
  const [assistants, setAssistants] = useState([]);
  const [selectedAssistant, setSelectedAssistant] = useState('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingSkill, setEditingSkill] = useState(null);
  const [deletingSkill, setDeletingSkill] = useState(null);
  const [filterCategory, setFilterCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [togglingSkillId, setTogglingSkillId] = useState(null);
  const [errorToast, setErrorToast] = useState(null);

  // Form State
  const [form, setForm] = useState({
    name: '',
    description: '',
    category: 'General',
    execution_type: 'manual',
    icon: 'Zap'
  });
  const [editForm, setEditForm] = useState({
    name: '',
    description: '',
    category: 'General',
    execution_type: 'manual',
    icon: 'Zap'
  });
  const [submitting, setSubmitting] = useState(false);

  const fetchInitialData = async () => {
    try {
      const astRes = await fetch('http://localhost:5000/api/assistants');
      const astJson = await astRes.json();
      if (astJson.success) {
        setAssistants(astJson.data || []);
      }
      await handleAssistantFilter('all');
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAssistantFilter = async (assistantId) => {
    setSelectedAssistant(assistantId);
    try {
      if (assistantId === 'all') {
        const res = await fetch('http://localhost:5000/api/skills');
        const data = await res.json();
        setSkills(data.data || []);
      } else {
        const res = await fetch(`http://localhost:5000/api/skills/assistant/${assistantId}`);
        const data = await res.json();
        setSkills(data.data || []);
      }
    } catch (err) {
      console.error('Failed to load skills:', err);
    }
  };

  useEffect(() => {
    fetchInitialData();
  }, []);

  const handleToggleSkill = async (skillId, currentAssigned) => {
    if (selectedAssistant === 'all') return;
    const newAssigned = !currentAssigned;

    setTogglingSkillId(skillId);
    setErrorToast(null);

    // Optimistic Update
    setSkills(prev => 
      prev.map(s => s.id === skillId ? { ...s, is_assigned: newAssigned ? 1 : 0 } : s)
    );

    try {
      const res = await fetch('http://localhost:5000/api/skills/assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assistant_id: parseInt(selectedAssistant),
          skill_id: skillId,
          is_enabled: newAssigned
        })
      });
      const data = await res.json();
      if (!data.success) {
        // Revert on failure
        setSkills(prev => 
          prev.map(s => s.id === skillId ? { ...s, is_assigned: currentAssigned ? 1 : 0 } : s)
        );
        showErrorToast('Failed to toggle skill assignment.');
      } else {
        // Re-fetch to sync assigned counts
        const res = await fetch(`http://localhost:5000/api/skills/assistant/${selectedAssistant}`);
        const data = await res.json();
        setSkills(data.data || []);
      }
    } catch (err) {
      console.error(err);
      // Revert on failure
      setSkills(prev => 
        prev.map(s => s.id === skillId ? { ...s, is_assigned: currentAssigned ? 1 : 0 } : s)
      );
      showErrorToast('Network error toggling skill.');
    } finally {
      setTogglingSkillId(null);
    }
  };

  const showErrorToast = (msg) => {
    setErrorToast(msg);
    setTimeout(() => setErrorToast(null), 2000);
  };

  const handleAddSkill = async (e) => {
    e.preventDefault();
    if (!form.name || !form.description) return;
    setSubmitting(true);

    try {
      const res = await fetch('http://localhost:5000/api/skills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      const json = await res.json();
      if (json.success) {
        setShowAddModal(false);
        setForm({
          name: '',
          description: '',
          category: 'General',
          execution_type: 'manual',
          icon: 'Zap'
        });
        handleAssistantFilter(selectedAssistant);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditSkill = async (e) => {
    e.preventDefault();
    if (!editForm.name || !editForm.description || !editingSkill) return;
    setSubmitting(true);

    try {
      const res = await fetch(`http://localhost:5000/api/skills/${editingSkill.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm)
      });
      const json = await res.json();
      if (json.success) {
        setEditingSkill(null);
        handleAssistantFilter(selectedAssistant);
      } else {
        showErrorToast('Failed to update skill.');
      }
    } catch (err) {
      console.error(err);
      showErrorToast('Failed to update skill.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSkill = async () => {
    if (!deletingSkill) return;
    setSubmitting(true);

    try {
      const res = await fetch(`http://localhost:5000/api/skills/${deletingSkill.id}`, {
        method: 'DELETE'
      });
      const json = await res.json();
      if (json.success) {
        setDeletingSkill(null);
        handleAssistantFilter(selectedAssistant);
      } else {
        showErrorToast('Failed to delete skill.');
      }
    } catch (err) {
      console.error(err);
      showErrorToast('Failed to delete skill.');
    } finally {
      setSubmitting(false);
    }
  };

  const categories = ['All', 'HR', 'Accounting', 'General', 'Legal', 'Operations', 'Custom'];

  const filteredSkills = skills.filter(s => {
    if (filterCategory === 'All') return true;
    return s.category?.toLowerCase() === filterCategory.toLowerCase();
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-purple-accent mb-4" />
          <p className="text-secondary text-sm">Loading skills directory...</p>
        </div>
      </div>
    );
  }

  const selectedAssistantObj = assistants.find(a => a.id === parseInt(selectedAssistant));
  const assistantName = selectedAssistantObj ? selectedAssistantObj.assistant_name : 'Assistant';

  return (
    <div className="space-y-6 text-primary text-left">
      {/* HEADER */}
      <div className="flex justify-between items-center bg-card p-6 rounded-xl border border-customBorder">
        <div>
          <h2 className="text-xl font-bold text-primary tracking-wide">Skills Directory</h2>
          <p className="text-xs text-muted mt-1">Manage capabilities available to your AI assistants</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-1.5 bg-purple-accent hover:bg-purple-light text-white text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer transition-colors shadow-md border-none"
        >
          <Plus className="h-4 w-4" /> Add Skill
        </button>
      </div>

      {/* ASSISTANT FILTER TAB BAR */}
      <div className="flex gap-2 bg-card p-2.5 rounded-lg border border-customBorder/60 w-fit">
        <button
          onClick={() => handleAssistantFilter('all')}
          className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
            selectedAssistant === 'all' 
              ? 'bg-purple-accent text-white' 
              : 'text-secondary hover:text-primary'
          }`}
        >
          All Skills
        </button>
        {assistants.map(ast => (
          <button
            key={ast.id}
            onClick={() => handleAssistantFilter(ast.id)}
            className={`flex items-center gap-2 px-4 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              selectedAssistant === ast.id 
                ? 'bg-hover border-l-2 border-purple-accent text-primary' 
                : 'text-secondary hover:text-primary'
            }`}
          >
            <div 
              className="h-4 w-4 rounded-full flex items-center justify-center text-white font-bold font-mono text-[8px]"
              style={{ backgroundColor: ast.avatar_color }}
            >
              {ast.avatar_letter}
            </div>
            <span>{ast.assistant_name}</span>
          </button>
        ))}
      </div>

      {/* CATEGORY FILTER */}
      <div className="flex gap-1.5 flex-wrap">
        {categories.map(cat => (
          <button
            key={cat}
            onClick={() => setFilterCategory(cat)}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
              filterCategory === cat 
                ? 'bg-hover text-primary border border-customBorder' 
                : 'border border-customBorder text-secondary hover:text-primary'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* SKILLS GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filteredSkills.map(skill => {
          const IconComp = iconMap[skill.icon] || Zap;
          const catColor = categoryColors[skill.category] || '#7C3AED';
          const isAssigned = skill.is_assigned === 1;
          const isToggling = togglingSkillId === skill.id;

          return (
            <div 
              key={skill.id}
              className="bg-card border border-customBorder rounded-xl p-5 shadow-md flex flex-col justify-between"
            >
              <div>
                {/* TOP */}
                <div className="flex justify-between items-start mb-4">
                  <div 
                    className="h-9 w-9 rounded-full flex items-center justify-center shadow"
                    style={{ backgroundColor: `${catColor}20`, color: catColor }}
                  >
                    <IconComp className="h-4.5 w-4.5" />
                  </div>
                  <div className="flex gap-1.5">
                    <span 
                      className="text-[9px] font-bold px-2 py-0.5 rounded-full border border-customBorder/60"
                      style={{ color: catColor, backgroundColor: `${catColor}10` }}
                    >
                      {skill.category}
                    </span>
                    <span className={`text-[9px] uppercase font-bold px-2 py-0.5 rounded-full ${executionTypeColors[skill.execution_type] || 'bg-slate-700'}`}>
                      {skill.execution_type}
                    </span>
                  </div>
                </div>

                {/* MIDDLE */}
                <h4 className="text-sm font-bold text-primary">{skill.name}</h4>
                <p className="text-xs text-secondary mt-1.5 leading-relaxed">{skill.description}</p>
              </div>

              {/* BOTTOM */}
              <div className="border-t border-customBorder/60 pt-3.5 mt-4 flex justify-between items-center h-10">
                {selectedAssistant === 'all' ? (
                  <div className="flex justify-between items-center w-full">
                    <span className="text-[11px] text-muted">
                      {Number(skill.assigned_count) || 0} assistants using this skill
                    </span>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          setEditingSkill(skill);
                          setEditForm({
                            name: skill.name,
                            description: skill.description,
                            category: skill.category || 'General',
                            execution_type: skill.execution_type || 'manual',
                            icon: skill.icon || 'Zap'
                          });
                        }}
                        className="p-1.5 bg-input hover:bg-info/20 hover:text-info text-secondary rounded-lg transition-colors cursor-pointer border border-customBorder"
                        title="Edit Skill"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => setDeletingSkill(skill)}
                        className="p-1.5 bg-input hover:bg-danger/20 hover:text-danger text-secondary rounded-lg transition-colors cursor-pointer border border-customBorder"
                        title="Delete Skill"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <span className="text-[11px] text-secondary font-medium">
                      Status for {assistantName}:
                    </span>

                    {isToggling ? (
                      <div className="flex items-center justify-center select-none py-1">
                        <Loader2 className="h-4 w-4 animate-spin text-purple-accent" />
                      </div>
                    ) : (
                      <div className="flex items-center gap-2.5">
                        <span className={`text-[11px] font-bold uppercase tracking-wider select-none transition-colors duration-200 ${isAssigned ? 'text-purple-accent' : 'text-muted'}`}>
                          {isAssigned ? 'Enabled' : 'Disabled'}
                        </span>
                        <div 
                          onClick={() => handleToggleSkill(skill.id, isAssigned)}
                          className={`relative inline-flex h-5.5 w-10 shrink-0 cursor-pointer rounded-full border border-transparent transition-colors duration-200 ease-in-out focus:outline-none items-center ${
                            isAssigned ? 'bg-purple-accent' : 'bg-input border-customBorder'
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${
                              isAssigned ? 'translate-x-[20px]' : 'translate-x-[2px]'
                            }`}
                          />
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}

        {filteredSkills.length === 0 && (
          <div className="col-span-1 md:col-span-2 bg-card border border-customBorder rounded-xl p-12 text-center text-secondary">
            <Zap className="h-8 w-8 mx-auto text-muted mb-2 animate-pulse" />
            <p className="text-sm font-semibold">No skills found</p>
            <p className="text-xs text-muted mt-1">Configure new workflow templates via the "+ Add Skill" trigger.</p>
          </div>
        )}
      </div>

      {/* ADD SKILL MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[999] flex items-center justify-center p-4">
          <div className="bg-card border border-customBorder rounded-xl max-w-md w-full overflow-hidden shadow-2xl animate-scale-up">
            <div className="px-6 py-4 border-b border-customBorder flex justify-between items-center">
              <h3 className="text-sm font-bold text-primary uppercase tracking-wider">Register New Skill</h3>
              <button 
                onClick={() => setShowAddModal(false)}
                className="text-muted hover:text-primary transition-colors cursor-pointer bg-transparent border-none"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <form onSubmit={handleAddSkill} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted uppercase tracking-wider block">Skill Name</label>
                <input 
                  type="text" 
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Leave Manager"
                  className="w-full bg-secondary border border-customBorder rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-purple-accent"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted uppercase tracking-wider block">Description</label>
                <textarea 
                  rows={3}
                  value={form.description}
                  onChange={e => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe the capability rules and conditions..."
                  className="w-full bg-secondary border border-customBorder rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-purple-accent resize-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-muted uppercase tracking-wider block">Category</label>
                  <select
                    value={form.category}
                    onChange={e => setForm({ ...form, category: e.target.value })}
                    className="w-full bg-secondary border border-customBorder rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-purple-accent cursor-pointer"
                  >
                    <option value="HR">HR</option>
                    <option value="Accounting">Accounting</option>
                    <option value="General">General</option>
                    <option value="Legal">Legal</option>
                    <option value="Operations">Operations</option>
                    <option value="Custom">Custom</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-muted uppercase tracking-wider block">Execution Type</label>
                  <select
                    value={form.execution_type}
                    onChange={e => setForm({ ...form, execution_type: e.target.value })}
                    className="w-full bg-secondary border border-customBorder rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-purple-accent cursor-pointer"
                  >
                    <option value="manual">Manual</option>
                    <option value="openclaw">OpenClaw</option>
                    <option value="api_call">API Call</option>
                    <option value="webhook">Webhook</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted uppercase tracking-wider block">Icon (Lucide name)</label>
                <select
                  value={form.icon}
                  onChange={e => setForm({ ...form, icon: e.target.value })}
                  className="w-full bg-secondary border border-customBorder rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-purple-accent cursor-pointer"
                >
                  <option value="Zap">Zap (Default)</option>
                  <option value="FileCheck">FileCheck</option>
                  <option value="Database">Database</option>
                  <option value="FileText">FileText</option>
                  <option value="Table">Table</option>
                  <option value="Search">Search</option>
                  <option value="BookOpen">BookOpen</option>
                  <option value="Shield">Shield</option>
                  <option value="Calculator">Calculator</option>
                  <option value="Calendar">Calendar</option>
                  <option value="Clock">Clock</option>
                </select>
              </div>

              <div className="pt-2 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="bg-transparent border border-customBorder hover:bg-hover text-secondary hover:text-primary text-xs font-bold py-2 px-4 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-purple-accent hover:bg-purple-light text-white text-xs font-bold py-2 px-5 rounded-lg cursor-pointer shadow flex items-center gap-1 border-none"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Register Skill
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT SKILL MODAL */}
      {editingSkill && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[999] flex items-center justify-center p-4">
          <div className="bg-card border border-customBorder rounded-xl max-w-md w-full overflow-hidden shadow-2xl animate-scale-up text-left">
            <div className="px-6 py-4 border-b border-customBorder flex justify-between items-center">
              <h3 className="text-sm font-bold text-primary uppercase tracking-wider">Modify Skill</h3>
              <button 
                onClick={() => setEditingSkill(null)}
                className="text-muted hover:text-primary transition-colors cursor-pointer bg-transparent border-none"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <form onSubmit={handleEditSkill} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted uppercase tracking-wider block">Skill Name</label>
                <input 
                  type="text" 
                  value={editForm.name}
                  onChange={e => setEditForm({ ...editForm, name: e.target.value })}
                  placeholder="e.g. Leave Manager"
                  className="w-full bg-secondary border border-customBorder rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-purple-accent"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted uppercase tracking-wider block">Description</label>
                <textarea 
                  rows={3}
                  value={editForm.description}
                  onChange={e => setEditForm({ ...editForm, description: e.target.value })}
                  placeholder="Describe the capability rules and conditions..."
                  className="w-full bg-secondary border border-customBorder rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-purple-accent resize-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-muted uppercase tracking-wider block">Category</label>
                  <select
                    value={editForm.category}
                    onChange={e => setEditForm({ ...editForm, category: e.target.value })}
                    className="w-full bg-secondary border border-customBorder rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-purple-accent cursor-pointer"
                  >
                    <option value="HR">HR</option>
                    <option value="Accounting">Accounting</option>
                    <option value="General">General</option>
                    <option value="Legal">Legal</option>
                    <option value="Operations">Operations</option>
                    <option value="Custom">Custom</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-muted uppercase tracking-wider block">Execution Type</label>
                  <select
                    value={editForm.execution_type}
                    onChange={e => setEditForm({ ...editForm, execution_type: e.target.value })}
                    className="w-full bg-secondary border border-customBorder rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-purple-accent cursor-pointer"
                  >
                    <option value="manual">Manual</option>
                    <option value="openclaw">OpenClaw</option>
                    <option value="api_call">API Call</option>
                    <option value="webhook">Webhook</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted uppercase tracking-wider block">Icon (Lucide name)</label>
                <select
                  value={editForm.icon}
                  onChange={e => setEditForm({ ...editForm, icon: e.target.value })}
                  className="w-full bg-secondary border border-customBorder rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-purple-accent cursor-pointer"
                >
                  <option value="Zap">Zap (Default)</option>
                  <option value="FileCheck">FileCheck</option>
                  <option value="Database">Database</option>
                  <option value="FileText">FileText</option>
                  <option value="Table">Table</option>
                  <option value="Search">Search</option>
                  <option value="BookOpen">BookOpen</option>
                  <option value="Shield">Shield</option>
                  <option value="Calculator">Calculator</option>
                  <option value="Calendar">Calendar</option>
                  <option value="Clock">Clock</option>
                </select>
              </div>

              <div className="pt-2 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setEditingSkill(null)}
                  className="bg-transparent border border-customBorder hover:bg-hover text-secondary hover:text-primary text-xs font-bold py-2 px-4 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-purple-accent hover:bg-purple-light text-white text-xs font-bold py-2 px-5 rounded-lg cursor-pointer shadow flex items-center gap-1 border-none"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE SKILL CONFIRMATION MODAL */}
      {deletingSkill && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[999] flex items-center justify-center p-4">
          <div className="bg-card border border-customBorder rounded-xl max-w-md w-full overflow-hidden shadow-2xl animate-scale-up text-left">
            <div className="px-6 py-4 border-b border-customBorder flex justify-between items-center bg-danger/10">
              <h3 className="text-sm font-bold text-danger uppercase tracking-wider">Delete Capability</h3>
              <button 
                onClick={() => setDeletingSkill(null)}
                className="text-muted hover:text-primary transition-colors cursor-pointer bg-transparent border-none"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-secondary leading-relaxed">
                Are you sure you want to delete the skill <strong className="text-primary">"{deletingSkill.name}"</strong>? This will remove the skill from all assigned assistants. This action cannot be undone.
              </p>

              <div className="pt-2 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setDeletingSkill(null)}
                  className="bg-transparent border border-customBorder hover:bg-hover text-secondary hover:text-primary text-xs font-bold py-2 px-4 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteSkill}
                  disabled={submitting}
                  className="bg-danger hover:bg-danger/80 text-white text-xs font-bold py-2 px-5 rounded-lg cursor-pointer shadow flex items-center gap-1 border-none"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Confirm Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ERROR TOAST */}
      {errorToast && (
        <div className="fixed bottom-5 right-5 z-[9999] bg-danger/10 border border-danger/20 text-danger p-4 rounded-lg shadow-2xl text-xs font-bold flex items-center gap-2">
          <X className="h-4 w-4" />
          <span>{errorToast}</span>
        </div>
      )}
    </div>
  );
}
