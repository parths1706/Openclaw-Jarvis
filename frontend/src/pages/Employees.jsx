import React, { useState, useEffect } from 'react';
import { Users, UserPlus, Mail, Calendar, Hash, Award, CheckCircle2, Clock3 } from 'lucide-react';

const Employees = () => {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Modal Form State
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    discord_id: '',
    discord_username: '',
    department: 'Engineering',
    join_date: new Date().toISOString().split('T')[0]
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchEmployees = async () => {
    try {
      setLoading(true);
      const res = await fetch('http://localhost:5000/api/employees');
      const json = await res.json();
      if (json.success) {
        setEmployees(json.data);
      } else {
        setError(json.message || 'Failed to fetch employees');
      }
    } catch (err) {
      console.error('Failed to load employees:', err);
      setError('Could not connect to the backend server');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);

    if (!formData.full_name || !formData.discord_id) {
      setFormError('Name and Discord ID are required.');
      setSubmitting(false);
      return;
    }

    try {
      const res = await fetch('http://localhost:5000/api/employees', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      });
      const json = await res.json();
      if (json.success) {
        setShowModal(false);
        // Reset form
        setFormData({
          full_name: '',
          email: '',
          discord_id: '',
          discord_username: '',
          department: 'Engineering',
          join_date: new Date().toISOString().split('T')[0]
        });
        fetchEmployees();
      } else {
        setFormError(json.message || 'Failed to add employee');
      }
    } catch (err) {
      console.error('Failed to create employee:', err);
      setFormError('Failed to communicate with server');
    } finally {
      setSubmitting(false);
    }
  };

  const getInitials = (name) => {
    if (!name) return 'EE';
    return name
      .split(' ')
      .map(part => part[0])
      .join('')
      .substring(0, 2)
      .toUpperCase();
  };

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-customBorder/40 gap-4">
        <div>
          <h2 className="text-xl font-bold text-primary tracking-wide flex items-center gap-2">
            <Users className="h-5 w-5 text-purple-accent" />
            Employee Management
          </h2>
          <p className="text-xs text-secondary mt-1">
            Manage InheritX Solutions staff directories, track probation status, and audit leave balances.
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-2 bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold px-4 py-2.5 rounded-lg transition shadow-md hover:shadow-lg cursor-pointer"
        >
          <UserPlus className="h-4 w-4" />
          Add Employee
        </button>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-4 rounded-lg text-xs">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center min-h-[40vh]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-purple-accent mx-auto mb-4"></div>
            <p className="text-secondary text-xs font-medium">Syncing employee registry...</p>
          </div>
        </div>
      ) : employees.length === 0 ? (
        <div className="bg-card border border-customBorder rounded-xl p-12 text-center select-none shadow-lg">
          <Users className="mx-auto h-12 w-12 text-muted mb-3" />
          <h3 className="text-sm font-semibold text-primary">No employees registered yet</h3>
          <p className="text-xs text-secondary mt-1 max-w-sm mx-auto">
            Get started by onboarding a new team member. Their probation date and quarterly leave allocation will be set automatically.
          </p>
          <button
            onClick={() => setShowModal(true)}
            className="mt-4 inline-flex items-center gap-2 bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold px-4 py-2.5 rounded-lg transition cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            Add First Employee
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {employees.map((emp) => {
            const initials = getInitials(emp.full_name);
            return (
              <div key={emp.id} className="bg-card border border-customBorder rounded-xl p-5 shadow-lg flex flex-col justify-between hover:border-customBorder/80 transition duration-200">
                <div>
                  {/* Card Top / Avatar + Status */}
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-purple-accent/15 border border-purple-accent/35 flex items-center justify-center font-bold text-purple-light tracking-wide text-xs">
                        {initials}
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-primary tracking-wide">{emp.full_name}</h3>
                        <p className="text-[10px] text-purple-light font-semibold uppercase tracking-wider">{emp.department}</p>
                      </div>
                    </div>

                    {/* Probation Badge */}
                    {emp.is_on_probation === 1 ? (
                      <span className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-400">
                        <Clock3 className="h-2.5 w-2.5" />
                        PROBATION
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-400">
                        <CheckCircle2 className="h-2.5 w-2.5" />
                        COMPLETED
                      </span>
                    )}
                  </div>

                  {/* Metadata List */}
                  <div className="mt-4 space-y-2 text-xs border-b border-customBorder/40 pb-4">
                    {emp.email && (
                      <div className="flex items-center gap-2 text-secondary">
                        <Mail className="h-3.5 w-3.5 shrink-0 text-muted" />
                        <span className="truncate">{emp.email}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-secondary">
                      <Hash className="h-3.5 w-3.5 shrink-0 text-muted" />
                      <span className="font-mono text-[10px]">Discord: {emp.discord_id} {emp.discord_username && `(@${emp.discord_username})`}</span>
                    </div>
                    <div className="flex items-center gap-2 text-secondary">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-muted" />
                      <span>Joined: {new Date(emp.join_date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</span>
                    </div>
                    <div className="flex items-center gap-2 text-secondary">
                      <Award className="h-3.5 w-3.5 shrink-0 text-muted" />
                      <span>Probation Ends: {new Date(emp.probation_end_date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</span>
                    </div>
                  </div>
                </div>

                {/* Balances Footer */}
                <div className="mt-4 pt-1">
                  <h4 className="text-[10px] font-bold text-muted uppercase tracking-wider mb-2">Leave Balances</h4>
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="bg-void border border-customBorder p-2 rounded-lg">
                      <div className="font-bold text-primary text-sm">{emp.cl_balance}</div>
                      <div className="text-[9px] text-muted font-medium mt-0.5">Casual (CL)</div>
                      <div className="text-[8px] text-secondary mt-1">Used: {emp.cl_used}</div>
                    </div>
                    <div className="bg-void border border-customBorder p-2 rounded-lg">
                      <div className="font-bold text-primary text-sm">{emp.sl_balance}</div>
                      <div className="text-[9px] text-muted font-medium mt-0.5">Sick (SL)</div>
                      <div className="text-[8px] text-secondary mt-1">Used: {emp.sl_used}</div>
                    </div>
                    <div className="bg-void border border-customBorder p-2 rounded-lg">
                      <div className="font-bold text-primary text-sm">{emp.el_balance}</div>
                      <div className="text-[9px] text-muted font-medium mt-0.5">Emergency (EL)</div>
                      <div className="text-[8px] text-secondary mt-1">Used: {emp.el_used}</div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Dialog */}
      {showModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 flex items-center justify-center p-4">
          <div className="relative bg-card border border-customBorder rounded-xl shadow-2xl max-w-md w-full overflow-hidden animate-fade-in">
            {/* Modal Title */}
            <div className="p-5 border-b border-customBorder/60 flex items-center justify-between">
              <h3 className="text-sm font-bold text-primary tracking-wide">Onboard New Employee</h3>
              <button 
                onClick={() => setShowModal(false)}
                className="text-secondary hover:text-primary text-xs font-semibold px-2 py-1 rounded hover:bg-hover transition cursor-pointer"
              >
                Close
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleFormSubmit} className="p-5 space-y-4">
              {formError && (
                <div className="bg-red-500/10 border border-red-500/30 text-red-400 p-3 rounded-lg text-xs">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-muted mb-1.5">Full Name *</label>
                <input
                  type="text"
                  name="full_name"
                  value={formData.full_name}
                  onChange={handleInputChange}
                  placeholder="e.g. Parth Patel"
                  className="w-full bg-input border border-customBorder rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] placeholder-slate-500 focus:outline-none focus:border-purple-accent"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted mb-1.5">Email Address</label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  placeholder="e.g. parth@inheritx.com"
                  className="w-full bg-input border border-customBorder rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] placeholder-slate-500 focus:outline-none focus:border-purple-accent"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1.5">Discord ID *</label>
                  <input
                    type="text"
                    name="discord_id"
                    value={formData.discord_id}
                    onChange={handleInputChange}
                    placeholder="e.g. 1511304513062"
                    className="w-full bg-input border border-customBorder rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] placeholder-slate-500 focus:outline-none focus:border-purple-accent"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1.5">Discord Username</label>
                  <input
                    type="text"
                    name="discord_username"
                    value={formData.discord_username}
                    onChange={handleInputChange}
                    placeholder="e.g. parth_inheritx"
                    className="w-full bg-input border border-customBorder rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] placeholder-slate-500 focus:outline-none focus:border-purple-accent"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1.5">Department</label>
                  <select
                    name="department"
                    value={formData.department}
                    onChange={handleInputChange}
                    className="w-full bg-input border border-customBorder rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-purple-accent"
                  >
                    <option value="Engineering">Engineering</option>
                    <option value="Design">Design</option>
                    <option value="HR & Admin">HR & Admin</option>
                    <option value="Sales & Marketing">Sales & Marketing</option>
                    <option value="Finance">Finance</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1.5">Join Date</label>
                  <input
                    type="date"
                    name="join_date"
                    value={formData.join_date}
                    onChange={handleInputChange}
                    className="w-full bg-input border border-customBorder rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-purple-accent"
                  />
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="bg-secondary border border-customBorder hover:text-primary px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn btn-primary"
                >
                  {submitting ? 'Onboarding...' : 'Onboard Employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Employees;
