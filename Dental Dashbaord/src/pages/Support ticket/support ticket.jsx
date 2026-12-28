import React, { useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "dentaflow_clinic_support_tickets_v1";

const INITIAL_TICKETS = [
  {
    id: "TKT-3011",
    clinicId: "CLN-001",
    clinicName: "Indiranagar Main",
    raisedBy: "Dr. Aarav Sharma",
    subject: "Need 14-day extension on Free Trial for data migration",
    category: "Subscription & Trial",
    priority: "High",
    status: "Open",
    screenshotName: "migration_preview.png",
    screenshotUrl: "",
  },
  {
    id: "TKT-3012",
    clinicId: "CLN-001",
    clinicName: "Koramangala Branch",
    raisedBy: "Dr. Priya Nair",
    subject: "Invoice PDF export missing GSTIN on second branch",
    category: "Billing & Invoices",
    priority: "Medium",
    status: "In Progress",
    screenshotName: "",
    screenshotUrl: "",
  },
];

const EMPTY_FORM = {
  clinicId: "CLN-001",
  clinicName: "Indiranagar Main",
  raisedBy: "Dr. Aarav Sharma",
  subject: "",
  category: "Technical Issue",
  priority: "Medium",
  status: "Open",
  screenshotName: "",
  screenshotUrl: "",
};

const PRIORITY_STYLES = {
  Low: "bg-slate-100 text-slate-700 border-slate-200",
  Medium: "bg-amber-50 text-amber-700 border-amber-200",
  High: "bg-rose-50 text-rose-700 border-rose-200",
  Critical: "bg-red-100 text-red-800 border-red-300",
};

function generateTicketId(existingTickets) {
  const maxNum = existingTickets.reduce((max, t) => {
    const match = /TKT-(\d+)/.exec(t.id);
    const num = match ? parseInt(match[1], 10) : 3010;
    return Math.max(max, num);
  }, 3010);
  return `TKT-${maxNum + 1}`;
}

export default function ClinicSupportTickets() {
  const [tickets, setTickets] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage errors and fall back to seed data
    }
    return INITIAL_TICKETS;
  });

  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [previewTicket, setPreviewTicket] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tickets));
    } catch {
      // Ignore quota errors if large screenshots are uploaded
    }
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      const matchesPriority =
        priorityFilter === "All" || t.priority === priorityFilter;
      const matchesSearch =
        !q ||
        [t.id, t.clinicId, t.clinicName, t.raisedBy, t.subject, t.category]
          .join(" ")
          .toLowerCase()
          .includes(q);
      return matchesPriority && matchesSearch;
    });
  }, [tickets, search, priorityFilter]);

  function openRaiseModal() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEditModal(ticket) {
    setEditingId(ticket.id);
    setForm({
      clinicId: ticket.clinicId,
      clinicName: ticket.clinicName,
      raisedBy: ticket.raisedBy,
      subject: ticket.subject,
      category: ticket.category,
      priority: ticket.priority,
      status: ticket.status || "Open",
      screenshotName: ticket.screenshotName || "",
      screenshotUrl: ticket.screenshotUrl || "",
    });
    setModalOpen(true);
  }

  function handleScreenshotChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({
        ...prev,
        screenshotName: file.name,
        screenshotUrl: typeof reader.result === "string" ? reader.result : "",
      }));
    };
    reader.readAsDataURL(file);
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!form.subject.trim() || !form.clinicName.trim() || !form.raisedBy.trim()) {
      return;
    }

    if (editingId) {
      setTickets((prev) =>
        prev.map((t) => (t.id === editingId ? { ...t, ...form } : t))
      );
    } else {
      const newTicket = {
        id: generateTicketId(tickets),
        ...form,
      };
      setTickets((prev) => [newTicket, ...prev]);
    }

    setModalOpen(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  function handleDelete(ticketId) {
    const confirmed = window.confirm(`Delete support ticket ${ticketId}?`);
    if (!confirmed) return;
    setTickets((prev) => prev.filter((t) => t.id !== ticketId));
  }

  return (
    <div className="w-full space-y-4 text-slate-900">
      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500 mb-1">
            DentaFlow &gt; Support &gt; Support Tickets
          </div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Support Tickets
          </h1>
          <p className="text-sm text-slate-500">
            Raise, track, edit, and manage clinic support requests with
            screenshot proof.
          </p>
        </div>

        <button
          type="button"
          onClick={openRaiseModal}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-blue-700 transition cursor-pointer"
        >
          <span className="text-base leading-none">+</span>
          Raise Support Ticket
        </button>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by Ticket ID, Clinic ID, Clinic Name, Raised By, Subject..."
          className="flex-1 min-w-[240px] rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="All">All Priorities</option>
          <option value="Low">Low</option>
          <option value="Medium">Medium</option>
          <option value="High">High</option>
          <option value="Critical">Critical</option>
        </select>
      </div>

      {/* Tickets Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-3">S.No</th>
                <th className="py-3 px-3">Ticket ID</th>
                <th className="py-3 px-3">Clinic ID</th>
                <th className="py-3 px-3">Clinic Name</th>
                <th className="py-3 px-3">Raised By</th>
                <th className="py-3 px-3">Subject</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3">Priority</th>
                <th className="py-3 px-3">Screenshot</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTickets.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="py-10 text-center text-slate-500"
                  >
                    No support tickets found. Click{" "}
                    <span className="font-medium text-slate-700">
                      Raise Support Ticket
                    </span>{" "}
                    to create one.
                  </td>
                </tr>
              ) : (
                filteredTickets.map((ticket, index) => (
                  <tr
                    key={ticket.id}
                    className="hover:bg-slate-50/80 transition"
                  >
                    <td className="py-3 px-3 text-slate-500 font-medium">
                      {index + 1}
                    </td>
                    <td className="py-3 px-3 font-semibold text-blue-700 whitespace-nowrap">
                      {ticket.id}
                    </td>
                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                      {ticket.clinicId}
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-900">
                      {ticket.clinicName}
                    </td>
                    <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                      {ticket.raisedBy}
                    </td>
                    <td className="py-3 px-3 text-slate-800 max-w-[260px]">
                      <div className="truncate" title={ticket.subject}>
                        {ticket.subject}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                      {ticket.category}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                          PRIORITY_STYLES[ticket.priority] ||
                          PRIORITY_STYLES.Medium
                        }`}
                      >
                        {ticket.priority}
                      </span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {ticket.screenshotUrl ? (
                        <button
                          type="button"
                          onClick={() => setPreviewTicket(ticket)}
                          className="inline-flex items-center gap-2 text-xs text-blue-600 hover:underline cursor-pointer"
                        >
                          <img
                            src={ticket.screenshotUrl}
                            alt={ticket.screenshotName || "Screenshot"}
                            className="h-8 w-12 rounded object-cover border border-slate-200"
                          />
                          <span>View</span>
                        </button>
                      ) : ticket.screenshotName ? (
                        <span className="text-xs text-slate-500">
                          {ticket.screenshotName}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(ticket)}
                          className="px-2.5 py-1 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(ticket.id)}
                          className="px-2.5 py-1 rounded-md border border-rose-200 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Raise / Edit Support Ticket Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-xl shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingId
                  ? `Edit Support Ticket (${editingId})`
                  : "Raise Support Ticket"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Clinic ID
                  </label>
                  <input
                    type="text"
                    required
                    value={form.clinicId}
                    onChange={(e) =>
                      setForm({ ...form, clinicId: e.target.value })
                    }
                    placeholder="CLN-001"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Clinic Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.clinicName}
                    onChange={(e) =>
                      setForm({ ...form, clinicName: e.target.value })
                    }
                    placeholder="Indiranagar Main"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Raised By
                  </label>
                  <input
                    type="text"
                    required
                    value={form.raisedBy}
                    onChange={(e) =>
                      setForm({ ...form, raisedBy: e.target.value })
                    }
                    placeholder="Dr. Aarav Sharma"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="Technical Issue">Technical Issue</option>
                    <option value="Subscription & Trial">
                      Subscription &amp; Trial
                    </option>
                    <option value="Billing & Invoices">
                      Billing &amp; Invoices
                    </option>
                    <option value="Data Migration">Data Migration</option>
                    <option value="Account & Access">Account &amp; Access</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Priority
                  </label>
                  <select
                    value={form.priority}
                    onChange={(e) =>
                      setForm({ ...form, priority: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Screenshot Upload
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleScreenshotChange}
                    className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-blue-50 file:text-blue-700 file:font-medium hover:file:bg-blue-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Subject
                </label>
                <input
                  type="text"
                  required
                  value={form.subject}
                  onChange={(e) =>
                    setForm({ ...form, subject: e.target.value })
                  }
                  placeholder="Describe the issue briefly..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              {form.screenshotUrl && (
                <div className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <img
                    src={form.screenshotUrl}
                    alt="Preview"
                    className="h-14 w-20 rounded object-cover border border-slate-200"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium text-slate-700 truncate">
                      {form.screenshotName}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({ ...form, screenshotName: "", screenshotUrl: "" })
                      }
                      className="text-xs text-rose-600 hover:underline cursor-pointer"
                    >
                      Remove screenshot
                    </button>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 text-sm font-medium text-white hover:bg-blue-700 cursor-pointer"
                >
                  {editingId ? "Save Changes" : "Submit Ticket"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Screenshot Preview Modal */}
      {previewTicket && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4"
          onClick={() => setPreviewTicket(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-3xl w-full p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="text-sm font-semibold text-slate-900">
                {previewTicket.id} — {previewTicket.screenshotName}
              </div>
              <button
                type="button"
                onClick={() => setPreviewTicket(null)}
                className="text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <img
              src={previewTicket.screenshotUrl}
              alt={previewTicket.screenshotName}
              className="w-full max-h-[70vh] object-contain rounded-lg bg-slate-100"
            />
          </div>
        </div>
      )}
    </div>
  );
}
