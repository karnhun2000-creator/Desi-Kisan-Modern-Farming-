import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus, Search, MapPin, Bell, MessageCircle, Printer, X, ChevronRight,
  Building2, Trash2, Phone, Home as HomeIcon, Calendar, ArrowLeft, Users, Wheat
} from 'lucide-react';

const STORAGE_KEY = 'kisan-khata-data-v1';

// ---------- Design tokens ----------
const COLORS = {
  paper: '#F6EEDC',
  card: '#FFFCF4',
  line: '#E1D3B4',
  ink: '#2A3447',
  inkSoft: '#8B7A5A',
  red: '#B5483D',   // "aapko milna hai" / udhaar diya
  green: '#3E7A5C', // "aapko dena hai" / paisa mila
  mustard: '#D9A441',
};

const SERIF = "'Noto Serif Devanagari', Georgia, 'Times New Roman', serif";
const SANS = "'Noto Sans Devanagari', 'Noto Sans', system-ui, -apple-system, sans-serif";

// ---------- Helpers ----------
function fmtMoney(n) {
  const v = Math.round(Math.abs(n || 0));
  return '₹' + v.toLocaleString('en-IN');
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function fmtDate(d) {
  if (!d) return '';
  const [y, m, day] = d.split('-');
  return `${day}/${m}/${y}`;
}

function calcBalance(farmer, transactions) {
  const list = transactions.filter((t) => t.farmerId === farmer.id);
  const due = list.filter((t) => t.type === 'due').reduce((s, t) => s + Number(t.amount), 0);
  const paid = list.filter((t) => t.type === 'paid').reduce((s, t) => s + Number(t.amount), 0);
  return (Number(farmer.opening) || 0) + due - paid;
}

function whatsappLink(phone, message) {
  let p = (phone || '').replace(/\D/g, '');
  if (p.length === 10) p = '91' + p;
  return `https://wa.me/${p}?text=${encodeURIComponent(message)}`;
}

function fillTemplate(tpl, farmer, balance, bizName) {
  const amt = balance > 0 ? fmtMoney(balance) : fmtMoney(0);
  return tpl
    .replaceAll('{नाम}', farmer.name || '')
    .replaceAll('{गाँव}', farmer.village || '')
    .replaceAll('{राशि}', amt)
    .replaceAll('{व्यापार}', bizName || '')
    .replaceAll('{तारीख}', fmtDate(farmer.dueDate));
}

// ---------- Small UI bits ----------
function Field({ label, children }) {
  return (
    <label className="block mb-3">
      <div className="text-xs mb-1" style={{ color: COLORS.inkSoft }}>{label}</div>
      {children}
    </label>
  );
}

const inputStyle = {
  width: '100%',
  background: '#FFFFFF',
  border: `1px solid ${COLORS.line}`,
  borderRadius: '8px',
  padding: '10px 12px',
  fontSize: '15px',
  color: COLORS.ink,
  outline: 'none',
};

function Empty({ icon: Icon, title, sub }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6">
      <div className="rounded-full p-4 mb-3" style={{ background: COLORS.card, border: `1px solid ${COLORS.line}` }}>
        <Icon size={28} color={COLORS.inkSoft} />
      </div>
      <div className="font-semibold mb-1" style={{ color: COLORS.ink, fontFamily: SERIF }}>{title}</div>
      {sub && <div className="text-sm" style={{ color: COLORS.inkSoft }}>{sub}</div>}
    </div>
  );
}

// ---------- App ----------
export default function App() {
  const [businesses, setBusinesses] = useState([{ id: 'b1', name: 'मेरा फार्म' }]);
  const [currentBizId, setCurrentBizId] = useState('b1');
  const [farmers, setFarmers] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState('home');

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [villageFilter, setVillageFilter] = useState(null);

  const [showAddFarmer, setShowAddFarmer] = useState(false);
  const [showBizSwitch, setShowBizSwitch] = useState(false);
  const [activeFarmerId, setActiveFarmerId] = useState(null);

  const [msgTemplate, setMsgTemplate] = useState(
    'नमस्ते {नाम} जी,\n{गाँव} खाते में आपका बकाया {राशि} है।\nकृपया जल्द भुगतान करें।\n- {व्यापार}'
  );
  const [msgAudience, setMsgAudience] = useState('all');
  const [msgVillage, setMsgVillage] = useState('');
  const [msgThreshold, setMsgThreshold] = useState('5000');

  const [reportScope, setReportScope] = useState('all');
  const [reportVillage, setReportVillage] = useState('');
  const [reportThreshold, setReportThreshold] = useState('5000');

  // Load
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d.businesses) setBusinesses(d.businesses);
        if (d.currentBizId) setCurrentBizId(d.currentBizId);
        if (d.farmers) setFarmers(d.farmers);
        if (d.transactions) setTransactions(d.transactions);
        if (d.msgTemplate) setMsgTemplate(d.msgTemplate);
      }
    } catch (e) {
      // no saved data yet
    }
    setLoaded(true);
  }, []);

  // Save
  useEffect(() => {
    if (!loaded) return;
    const payload = { businesses, currentBizId, farmers, transactions, msgTemplate };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {
      // storage full or unavailable
    }
  }, [businesses, currentBizId, farmers, transactions, msgTemplate, loaded]);

  const currentBiz = businesses.find((b) => b.id === currentBizId) || businesses[0];

  const bizFarmers = useMemo(
    () => farmers.filter((f) => f.bizId === currentBizId),
    [farmers, currentBizId]
  );

  const farmersWithBalance = useMemo(
    () => bizFarmers.map((f) => ({ ...f, balance: calcBalance(f, transactions) })),
    [bizFarmers, transactions]
  );

  const villages = useMemo(() => {
    const set = new Set(bizFarmers.map((f) => f.village).filter(Boolean));
    return Array.from(set);
  }, [bizFarmers]);

  const filteredFarmers = useMemo(() => {
    let list = farmersWithBalance;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (f) => f.name.toLowerCase().includes(q) || (f.village || '').toLowerCase().includes(q)
      );
    }
    if (villageFilter) list = list.filter((f) => f.village === villageFilter);
    if (filter !== 'all') {
      const th = Number(filter);
      list = list.filter((f) => f.balance >= th);
    }
    return [...list].sort((a, b) => b.balance - a.balance);
  }, [farmersWithBalance, search, villageFilter, filter]);

  const totals = useMemo(() => {
    let toGet = 0, toGive = 0;
    farmersWithBalance.forEach((f) => {
      if (f.balance > 0) toGet += f.balance;
      else toGive += Math.abs(f.balance);
    });
    return { toGet, toGive };
  }, [farmersWithBalance]);

  const villageTotals = useMemo(() => {
    const map = {};
    farmersWithBalance.forEach((f) => {
      const v = f.village || 'अन्य';
      if (!map[v]) map[v] = { village: v, toGet: 0, toGive: 0, count: 0 };
      if (f.balance > 0) map[v].toGet += f.balance;
      else map[v].toGive += Math.abs(f.balance);
      map[v].count++;
    });
    return Object.values(map).sort((a, b) => b.toGet - a.toGet);
  }, [farmersWithBalance]);

  const reminders = useMemo(() => {
    const today = todayStr();
    return [...farmersWithBalance]
      .filter((f) => f.dueDate)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .map((f) => ({ ...f, status: f.dueDate < today ? 'overdue' : f.dueDate === today ? 'today' : 'upcoming' }));
  }, [farmersWithBalance]);

  const activeFarmer = farmersWithBalance.find((f) => f.id === activeFarmerId);

  // --- mutations ---
  function addFarmer(data) {
    const f = {
      id: 'f' + Date.now(),
      bizId: currentBizId,
      name: data.name,
      village: data.village || '',
      phone: data.phone || '',
      opening: Number(data.opening) || 0,
      dueDate: data.dueDate || '',
    };
    setFarmers((prev) => [...prev, f]);
    setShowAddFarmer(false);
  }

  function deleteFarmer(id) {
    setFarmers((prev) => prev.filter((f) => f.id !== id));
    setTransactions((prev) => prev.filter((t) => t.farmerId !== id));
    setActiveFarmerId(null);
  }

  function updateFarmer(id, patch) {
    setFarmers((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  }

  function addTransaction(farmerId, data) {
    const t = {
      id: 't' + Date.now(),
      farmerId,
      type: data.type,
      amount: Number(data.amount),
      date: data.date || todayStr(),
      note: data.note || '',
    };
    setTransactions((prev) => [...prev, t]);
  }

  function deleteTransaction(id) {
    setTransactions((prev) => prev.filter((t) => t.id !== id));
  }

  function addBusiness(name) {
    const id = 'b' + Date.now();
    setBusinesses((prev) => [...prev, { id, name }]);
    setCurrentBizId(id);
  }

  if (!loaded) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: COLORS.paper }}>
        <div style={{ color: COLORS.inkSoft, fontFamily: SERIF }}>लोड हो रहा है...</div>
      </div>
    );
  }

  return (
    <div style={{ fontFamily: SANS, background: COLORS.paper, minHeight: '100vh', position: 'relative' }} className="pb-20">
      <style>{`
        @media print {
          .no-print { display: none !important; }
        }
        input:focus, textarea:focus, select:focus { border-color: ${COLORS.mustard} !important; }
      `}</style>

      {/* signature ledger margin line */}
      <div className="no-print" style={{ position: 'fixed', top: 0, bottom: 0, left: '12%', width: '2px', background: COLORS.red, opacity: 0.18, zIndex: 0, pointerEvents: 'none' }} />

      {/* Header */}
      <header className="no-print sticky top-0 z-20" style={{ background: COLORS.paper, borderBottom: `1px solid ${COLORS.line}` }}>
        <div className="px-4 pt-4 pb-2 flex items-center justify-between">
          <div>
            <h1 style={{ fontFamily: SERIF, color: COLORS.ink }} className="text-xl font-bold leading-tight flex items-center gap-2">
              <Wheat size={22} color={COLORS.green} /> किसान खाता
            </h1>
            <button onClick={() => setShowBizSwitch(true)} className="text-xs flex items-center gap-1 mt-0.5" style={{ color: COLORS.inkSoft }}>
              <Building2 size={12} /> {currentBiz?.name} <ChevronRight size={12} />
            </button>
          </div>
          <button
            onClick={() => setShowAddFarmer(true)}
            className="rounded-full p-3 active:scale-95 transition-transform"
            style={{ background: COLORS.ink, color: COLORS.card }}
            aria-label="नया खाता जोड़ें"
          >
            <Plus size={20} />
          </button>
        </div>
        <div className="px-4 pb-3 grid grid-cols-2 gap-3">
          <div className="rounded-lg p-3" style={{ background: COLORS.card, borderLeft: `4px solid ${COLORS.red}` }}>
            <div className="text-xs" style={{ color: COLORS.inkSoft }}>आपको मिलना है</div>
            <div style={{ color: COLORS.red, fontFamily: SERIF }} className="text-lg font-bold">{fmtMoney(totals.toGet)}</div>
          </div>
          <div className="rounded-lg p-3" style={{ background: COLORS.card, borderLeft: `4px solid ${COLORS.green}` }}>
            <div className="text-xs" style={{ color: COLORS.inkSoft }}>आपको देना है</div>
            <div style={{ color: COLORS.green, fontFamily: SERIF }} className="text-lg font-bold">{fmtMoney(totals.toGive)}</div>
          </div>
        </div>
      </header>

      <main className="px-4 py-3 relative" style={{ zIndex: 1 }}>
        {tab === 'home' && (
          <HomeTab
            search={search} setSearch={setSearch}
            filter={filter} setFilter={setFilter}
            villages={villages} villageFilter={villageFilter} setVillageFilter={setVillageFilter}
            list={filteredFarmers}
            onOpen={(id) => setActiveFarmerId(id)}
          />
        )}
        {tab === 'village' && (
          <VillageTab
            data={villageTotals}
            onSelect={(v) => { setVillageFilter(v); setTab('home'); }}
          />
        )}
        {tab === 'reminder' && (
          <ReminderTab
            list={reminders}
            bizName={currentBiz?.name}
            onOpen={(id) => setActiveFarmerId(id)}
          />
        )}
        {tab === 'message' && (
          <MessageTab
            audience={msgAudience} setAudience={setMsgAudience}
            villages={villages} village={msgVillage} setVillage={setMsgVillage}
            threshold={msgThreshold} setThreshold={setMsgThreshold}
            template={msgTemplate} setTemplate={setMsgTemplate}
            farmers={farmersWithBalance}
            bizName={currentBiz?.name}
          />
        )}
        {tab === 'report' && (
          <ReportTab
            scope={reportScope} setScope={setReportScope}
            villages={villages} village={reportVillage} setVillage={setReportVillage}
            threshold={reportThreshold} setThreshold={setReportThreshold}
            farmers={farmersWithBalance}
            bizName={currentBiz?.name}
            totals={totals}
          />
        )}
      </main>

      {/* Bottom nav */}
      <nav className="no-print fixed bottom-0 left-0 right-0 z-20 grid grid-cols-5" style={{ background: COLORS.card, borderTop: `1px solid ${COLORS.line}` }}>
        <NavBtn icon={HomeIcon} label="खाते" active={tab === 'home'} onClick={() => setTab('home')} />
        <NavBtn icon={MapPin} label="गाँव" active={tab === 'village'} onClick={() => setTab('village')} />
        <NavBtn icon={Bell} label="रिमाइंडर" active={tab === 'reminder'} onClick={() => setTab('reminder')} badge={reminders.filter(r => r.status !== 'upcoming').length} />
        <NavBtn icon={MessageCircle} label="मैसेज" active={tab === 'message'} onClick={() => setTab('message')} />
        <NavBtn icon={Printer} label="रिपोर्ट" active={tab === 'report'} onClick={() => setTab('report')} />
      </nav>

      {/* Modals */}
      {showAddFarmer && (
        <AddFarmerModal onClose={() => setShowAddFarmer(false)} onSave={addFarmer} />
      )}

      {activeFarmer && (
        <FarmerDetail
          farmer={activeFarmer}
          transactions={transactions.filter((t) => t.farmerId === activeFarmer.id)}
          bizName={currentBiz?.name}
          onClose={() => setActiveFarmerId(null)}
          onAddTxn={(data) => addTransaction(activeFarmer.id, data)}
          onDeleteTxn={deleteTransaction}
          onUpdateFarmer={(patch) => updateFarmer(activeFarmer.id, patch)}
          onDeleteFarmer={() => deleteFarmer(activeFarmer.id)}
        />
      )}

      {showBizSwitch && (
        <BizSwitchModal
          businesses={businesses}
          currentBizId={currentBizId}
          onSelect={(id) => { setCurrentBizId(id); setShowBizSwitch(false); }}
          onAdd={addBusiness}
          onClose={() => setShowBizSwitch(false)}
        />
      )}
    </div>
  );
}

// ---------- Nav button ----------
function NavBtn({ icon: Icon, label, active, onClick, badge }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center justify-center py-2 relative" style={{ color: active ? COLORS.ink : COLORS.inkSoft }}>
      <div className="relative">
        <Icon size={20} strokeWidth={active ? 2.5 : 2} />
        {!!badge && (
          <span className="absolute -top-1.5 -right-2 text-[10px] rounded-full px-1 min-w-[14px] text-center" style={{ background: COLORS.red, color: '#fff' }}>{badge}</span>
        )}
      </div>
      <span className="text-[11px] mt-0.5">{label}</span>
    </button>
  );
}

// ---------- Home Tab ----------
function HomeTab({ search, setSearch, filter, setFilter, villages, villageFilter, setVillageFilter, list, onOpen }) {
  const filterChips = [
    { id: 'all', label: 'सभी' },
    { id: '5000', label: '₹5,000+' },
    { id: '10000', label: '₹10,000+' },
    { id: '50000', label: '₹50,000+' },
  ];
  return (
    <div>
      <div className="relative mb-3">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2" color={COLORS.inkSoft} />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="नाम या गाँव से खोजें"
          style={{ ...inputStyle, paddingLeft: '34px' }}
        />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 mb-1" style={{ scrollbarWidth: 'none' }}>
        {filterChips.map((c) => (
          <Chip key={c.id} active={filter === c.id} onClick={() => setFilter(c.id)}>{c.label}</Chip>
        ))}
      </div>

      {villages.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-3" style={{ scrollbarWidth: 'none' }}>
          <Chip active={!villageFilter} onClick={() => setVillageFilter(null)}>सभी गाँव</Chip>
          {villages.map((v) => (
            <Chip key={v} active={villageFilter === v} onClick={() => setVillageFilter(villageFilter === v ? null : v)}>{v}</Chip>
          ))}
        </div>
      )}

      {list.length === 0 ? (
        <Empty icon={Users} title="कोई खाता नहीं मिला" sub="ऊपर + दबाकर नया खाता जोड़ें" />
      ) : (
        <div className="space-y-2">
          {list.map((f, idx) => (
            <div key={f.id} onClick={() => onOpen(f.id)} className="rounded-lg p-3 flex items-center justify-between active:opacity-70" style={{ background: COLORS.card, border: `1px solid ${COLORS.line}` }}>
              <div className="flex items-center gap-3 min-w-0">
                <div className="text-xs w-6 text-right shrink-0" style={{ color: COLORS.inkSoft }}>{idx + 1}.</div>
                <div className="min-w-0">
                  <div className="font-semibold truncate" style={{ color: COLORS.ink }}>{f.name}</div>
                  <div className="text-xs flex items-center gap-1 mt-0.5" style={{ color: COLORS.inkSoft }}>
                    {f.village && <><MapPin size={11} /> {f.village}</>}
                    {f.dueDate && <span className="ml-1">• {fmtDate(f.dueDate)}</span>}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0 ml-2">
                <div style={{ fontFamily: SERIF, color: f.balance >= 0 ? COLORS.red : COLORS.green }} className="font-bold">
                  {fmtMoney(f.balance)}
                </div>
                <div className="text-[10px]" style={{ color: COLORS.inkSoft }}>{f.balance >= 0 ? 'मिलना है' : 'देना है'}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Chip({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className="text-xs px-3 py-1.5 rounded-full whitespace-nowrap shrink-0"
      style={{
        background: active ? COLORS.ink : COLORS.card,
        color: active ? COLORS.card : COLORS.inkSoft,
        border: `1px solid ${active ? COLORS.ink : COLORS.line}`,
      }}
    >
      {children}
    </button>
  );
}

// ---------- Village Tab ----------
function VillageTab({ data, onSelect }) {
  if (data.length === 0) {
    return <Empty icon={MapPin} title="कोई गाँव डेटा नहीं" sub="खाते जोड़ें और उनमें गाँव का नाम भरें" />;
  }
  return (
    <div>
      <div style={{ fontFamily: SERIF, color: COLORS.ink }} className="text-base font-bold mb-3">गाँव अनुसार कुल हिसाब</div>
      <div className="space-y-2">
        {data.map((v) => (
          <div key={v.village} onClick={() => onSelect(v.village)} className="rounded-lg p-3 active:opacity-70" style={{ background: COLORS.card, border: `1px solid ${COLORS.line}` }}>
            <div className="flex items-center justify-between mb-1">
              <div className="font-semibold flex items-center gap-1" style={{ color: COLORS.ink }}><MapPin size={14} />{v.village}</div>
              <div className="text-xs" style={{ color: COLORS.inkSoft }}>{v.count} खाते</div>
            </div>
            <div className="flex gap-4 text-sm">
              <div><span style={{ color: COLORS.inkSoft }}>मिलना: </span><span style={{ color: COLORS.red, fontFamily: SERIF }} className="font-bold">{fmtMoney(v.toGet)}</span></div>
              <div><span style={{ color: COLORS.inkSoft }}>देना: </span><span style={{ color: COLORS.green, fontFamily: SERIF }} className="font-bold">{fmtMoney(v.toGive)}</span></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- Reminder Tab ----------
function ReminderTab({ list, bizName, onOpen }) {
  if (list.length === 0) {
    return <Empty icon={Bell} title="कोई रिमाइंडर सेट नहीं" sub="किसी खाते में जाकर 'अगली तारीख' सेट करें" />;
  }
  const labels = { overdue: 'समय निकल गया', today: 'आज', upcoming: 'आने वाली' };
  const colors = { overdue: COLORS.red, today: COLORS.mustard, upcoming: COLORS.inkSoft };
  return (
    <div className="space-y-2">
      {list.map((f) => {
        const msg = `नमस्ते ${f.name} जी,\n${f.village || ''} खाते में आपका भुगतान ${fmtDate(f.dueDate)} को निर्धारित है। बकाया ${fmtMoney(f.balance)} है।\n- ${bizName || ''}`;
        return (
          <div key={f.id} className="rounded-lg p-3" style={{ background: COLORS.card, border: `1px solid ${COLORS.line}`, borderLeft: `4px solid ${colors[f.status]}` }}>
            <div className="flex items-center justify-between">
              <div onClick={() => onOpen(f.id)} className="min-w-0">
                <div className="font-semibold" style={{ color: COLORS.ink }}>{f.name}</div>
                <div className="text-xs" style={{ color: COLORS.inkSoft }}>{f.village} • {fmtDate(f.dueDate)} • <span style={{ color: colors[f.status] }}>{labels[f.status]}</span></div>
              </div>
              <div style={{ fontFamily: SERIF, color: f.balance >= 0 ? COLORS.red : COLORS.green }} className="font-bold shrink-0 ml-2">{fmtMoney(f.balance)}</div>
            </div>
            {f.phone && (
              <a href={whatsappLink(f.phone, msg)} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs px-3 py-1.5 rounded-full" style={{ background: COLORS.green, color: '#fff' }}>
                <MessageCircle size={12} /> WhatsApp रिमाइंडर भेजें
              </a>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------- Message Tab ----------
function MessageTab({ audience, setAudience, villages, village, setVillage, threshold, setThreshold, template, setTemplate, farmers, bizName }) {
  const matched = useMemo(() => {
    let list = farmers.filter((f) => f.balance > 0);
    if (audience === 'village' && village) list = list.filter((f) => f.village === village);
    if (audience === 'threshold') list = list.filter((f) => f.balance >= Number(threshold));
    return list.sort((a, b) => b.balance - a.balance);
  }, [farmers, audience, village, threshold]);

  return (
    <div>
      <div style={{ fontFamily: SERIF, color: COLORS.ink }} className="text-base font-bold mb-3">बल्क मैसेज भेजें</div>

      <Field label="किसे भेजना है?">
        <div className="flex gap-2 flex-wrap">
          <Chip active={audience === 'all'} onClick={() => setAudience('all')}>सभी (बकाया वाले)</Chip>
          <Chip active={audience === 'village'} onClick={() => setAudience('village')}>गाँव अनुसार</Chip>
          <Chip active={audience === 'threshold'} onClick={() => setAudience('threshold')}>राशि सीमा</Chip>
        </div>
      </Field>

      {audience === 'village' && (
        <Field label="गाँव चुनें">
          <select value={village} onChange={(e) => setVillage(e.target.value)} style={inputStyle}>
            <option value="">-- चुनें --</option>
            {villages.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </Field>
      )}

      {audience === 'threshold' && (
        <Field label="न्यूनतम राशि">
          <select value={threshold} onChange={(e) => setThreshold(e.target.value)} style={inputStyle}>
            <option value="5000">₹5,000 या ज़्यादा</option>
            <option value="10000">₹10,000 या ज़्यादा</option>
            <option value="50000">₹50,000 या ज़्यादा</option>
          </select>
        </Field>
      )}

      <Field label="मैसेज टेम्पलेट">
        <textarea value={template} onChange={(e) => setTemplate(e.target.value)} rows={5} style={{ ...inputStyle, resize: 'vertical' }} />
        <div className="text-[11px] mt-1" style={{ color: COLORS.inkSoft }}>
          प्रयोग करें: {'{नाम}'}, {'{गाँव}'}, {'{राशि}'}, {'{व्यापार}'}, {'{तारीख}'}
        </div>
      </Field>

      <div className="rounded-lg p-3 mb-3" style={{ background: '#FFF6E0', border: `1px solid ${COLORS.mustard}` }}>
        <div className="text-sm" style={{ color: COLORS.ink }}>
          <strong>{matched.length}</strong> किसानों को मैसेज तैयार है। नीचे हर नाम पर टैप करके WhatsApp में भेजें।
        </div>
        <div className="text-[11px] mt-1" style={{ color: COLORS.inkSoft }}>
          नोट: एक साथ सभी को ऑटोमैटिक SMS भेजना (बल्क SMS गेटवे) इस ऐप में संभव नहीं है — उसके लिए अलग से SMS सेवा (जैसे MSG91, Twilio) जोड़नी होगी। यहाँ हर किसान के लिए WhatsApp मैसेज एक टैप में खुल जाता है।
        </div>
      </div>

      {matched.length === 0 ? (
        <Empty icon={MessageCircle} title="कोई किसान नहीं मिला" sub="फ़िल्टर बदलकर देखें" />
      ) : (
        <div className="space-y-2">
          {matched.map((f) => (
            <div key={f.id} className="rounded-lg p-3 flex items-center justify-between" style={{ background: COLORS.card, border: `1px solid ${COLORS.line}` }}>
              <div className="min-w-0">
                <div className="font-semibold truncate" style={{ color: COLORS.ink }}>{f.name}</div>
                <div className="text-xs" style={{ color: COLORS.inkSoft }}>{f.village} • {fmtMoney(f.balance)}</div>
              </div>
              {f.phone ? (
                <a href={whatsappLink(f.phone, fillTemplate(template, f, f.balance, bizName))} target="_blank" rel="noreferrer" className="shrink-0 ml-2 text-xs px-3 py-1.5 rounded-full flex items-center gap-1" style={{ background: COLORS.green, color: '#fff' }}>
                  <MessageCircle size={12} /> भेजें
                </a>
              ) : (
                <span className="text-xs shrink-0 ml-2" style={{ color: COLORS.inkSoft }}>नंबर नहीं</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- Report Tab ----------
function ReportTab({ scope, setScope, villages, village, setVillage, threshold, setThreshold, farmers, bizName, totals }) {
  const list = useMemo(() => {
    let l = farmers;
    if (scope === 'village' && village) l = l.filter((f) => f.village === village);
    if (scope === 'threshold') l = l.filter((f) => Math.abs(f.balance) >= Number(threshold));
    return [...l].sort((a, b) => b.balance - a.balance);
  }, [farmers, scope, village, threshold]);

  const sumGet = list.filter((f) => f.balance > 0).reduce((s, f) => s + f.balance, 0);
  const sumGive = list.filter((f) => f.balance < 0).reduce((s, f) => s + Math.abs(f.balance), 0);

  return (
    <div>
      <div className="no-print">
        <div style={{ fontFamily: SERIF, color: COLORS.ink }} className="text-base font-bold mb-3">रिपोर्ट तैयार करें</div>
        <Field label="किसके लिए?">
          <div className="flex gap-2 flex-wrap">
            <Chip active={scope === 'all'} onClick={() => setScope('all')}>सभी खाते</Chip>
            <Chip active={scope === 'village'} onClick={() => setScope('village')}>गाँव अनुसार</Chip>
            <Chip active={scope === 'threshold'} onClick={() => setScope('threshold')}>राशि सीमा</Chip>
          </div>
        </Field>
        {scope === 'village' && (
          <Field label="गाँव चुनें">
            <select value={village} onChange={(e) => setVillage(e.target.value)} style={inputStyle}>
              <option value="">-- चुनें --</option>
              {villages.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </Field>
        )}
        {scope === 'threshold' && (
          <Field label="न्यूनतम राशि">
            <select value={threshold} onChange={(e) => setThreshold(e.target.value)} style={inputStyle}>
              <option value="5000">₹5,000 या ज़्यादा</option>
              <option value="10000">₹10,000 या ज़्यादा</option>
              <option value="50000">₹50,000 या ज़्यादा</option>
            </select>
          </Field>
        )}
        <button onClick={() => window.print()} className="w-full mb-4 py-2.5 rounded-lg font-semibold flex items-center justify-center gap-2" style={{ background: COLORS.ink, color: COLORS.card }}>
          <Printer size={16} /> प्रिंट / PDF सेव करें
        </button>
      </div>

      {/* printable area */}
      <div className="rounded-lg p-3" style={{ background: COLORS.card, border: `1px solid ${COLORS.line}` }}>
        <div style={{ fontFamily: SERIF, color: COLORS.ink }} className="text-lg font-bold">{bizName}</div>
        <div className="text-xs mb-2" style={{ color: COLORS.inkSoft }}>रिपोर्ट तारीख: {fmtDate(todayStr())}</div>
        <div className="flex gap-4 text-sm mb-3">
          <div><span style={{ color: COLORS.inkSoft }}>कुल मिलना: </span><span style={{ color: COLORS.red, fontFamily: SERIF }} className="font-bold">{fmtMoney(sumGet)}</span></div>
          <div><span style={{ color: COLORS.inkSoft }}>कुल देना: </span><span style={{ color: COLORS.green, fontFamily: SERIF }} className="font-bold">{fmtMoney(sumGive)}</span></div>
        </div>
        <table className="w-full text-sm" style={{ borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: `1px solid ${COLORS.line}` }}>
              <th className="text-left py-1" style={{ color: COLORS.inkSoft }}>#</th>
              <th className="text-left py-1" style={{ color: COLORS.inkSoft }}>नाम</th>
              <th className="text-left py-1" style={{ color: COLORS.inkSoft }}>गाँव</th>
              <th className="text-right py-1" style={{ color: COLORS.inkSoft }}>बकाया</th>
            </tr>
          </thead>
          <tbody>
            {list.map((f, i) => (
              <tr key={f.id} style={{ borderBottom: `1px solid ${COLORS.line}` }}>
                <td className="py-1">{i + 1}</td>
                <td className="py-1">{f.name}</td>
                <td className="py-1">{f.village}</td>
                <td className="py-1 text-right" style={{ color: f.balance >= 0 ? COLORS.red : COLORS.green, fontFamily: SERIF }}>{fmtMoney(f.balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.length === 0 && <div className="text-center py-6 text-sm" style={{ color: COLORS.inkSoft }}>कोई डेटा नहीं</div>}
      </div>
    </div>
  );
}

// ---------- Add Farmer Modal ----------
function AddFarmerModal({ onClose, onSave }) {
  const [name, setName] = useState('');
  const [village, setVillage] = useState('');
  const [phone, setPhone] = useState('');
  const [opening, setOpening] = useState('');
  const [openingType, setOpeningType] = useState('due'); // due = milna hai, paid = dena hai
  const [dueDate, setDueDate] = useState('');

  function handleSave() {
    if (!name.trim()) return;
    const op = Number(opening) || 0;
    onSave({
      name: name.trim(),
      village: village.trim(),
      phone: phone.trim(),
      opening: openingType === 'due' ? op : -op,
      dueDate,
    });
  }

  return (
    <ModalShell title="नया खाता जोड़ें" onClose={onClose}>
      <Field label="किसान / ग्राहक का नाम *">
        <input value={name} onChange={(e) => setName(e.target.value)} style={inputStyle} placeholder="जैसे: रामलाल यादव" />
      </Field>
      <Field label="गाँव">
        <input value={village} onChange={(e) => setVillage(e.target.value)} style={inputStyle} placeholder="जैसे: बरखेड़ा" />
      </Field>
      <Field label="मोबाइल नंबर (WhatsApp के लिए)">
        <input value={phone} onChange={(e) => setPhone(e.target.value)} style={inputStyle} placeholder="10 अंकों का नंबर" inputMode="numeric" />
      </Field>
      <Field label="शुरुआती बैलेंस (अगर हो तो)">
        <div className="flex gap-2">
          <input value={opening} onChange={(e) => setOpening(e.target.value)} style={inputStyle} placeholder="0" inputMode="decimal" />
          <select value={openingType} onChange={(e) => setOpeningType(e.target.value)} style={{ ...inputStyle, width: '140px' }}>
            <option value="due">मिलना है</option>
            <option value="paid">देना है</option>
          </select>
        </div>
      </Field>
      <Field label="अगली तारीख (रिमाइंडर)">
        <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} style={inputStyle} />
      </Field>
      <button onClick={handleSave} disabled={!name.trim()} className="w-full py-2.5 rounded-lg font-semibold mt-1" style={{ background: name.trim() ? COLORS.ink : COLORS.line, color: COLORS.card }}>
        खाता जोड़ें
      </button>
    </ModalShell>
  );
}

// ---------- Farmer Detail ----------
function FarmerDetail({ farmer, transactions, bizName, onClose, onAddTxn, onDeleteTxn, onUpdateFarmer, onDeleteFarmer }) {
  const [type, setType] = useState('due');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(todayStr());
  const [confirmDelete, setConfirmDelete] = useState(false);

  function submit() {
    const a = Number(amount);
    if (!a || a <= 0) return;
    onAddTxn({ type, amount: a, note, date });
    setAmount('');
    setNote('');
  }

  const sorted = [...transactions].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const msg = `नमस्ते ${farmer.name} जी,\n${farmer.village || ''} खाते में आपका बकाया ${fmtMoney(farmer.balance)} है।\n- ${bizName || ''}`;

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto" style={{ background: COLORS.paper }}>
      <div className="sticky top-0 px-4 py-3 flex items-center gap-3" style={{ background: COLORS.paper, borderBottom: `1px solid ${COLORS.line}` }}>
        <button onClick={onClose}><ArrowLeft size={20} color={COLORS.ink} /></button>
        <div className="min-w-0">
          <div className="font-bold truncate" style={{ color: COLORS.ink, fontFamily: SERIF }}>{farmer.name}</div>
          <div className="text-xs" style={{ color: COLORS.inkSoft }}>{farmer.village}</div>
        </div>
      </div>

      <div className="px-4 py-3">
        <div className="rounded-lg p-3 mb-3 text-center" style={{ background: COLORS.card, border: `1px solid ${COLORS.line}` }}>
          <div className="text-xs" style={{ color: COLORS.inkSoft }}>{farmer.balance >= 0 ? 'आपको मिलना है' : 'आपको देना है'}</div>
          <div style={{ color: farmer.balance >= 0 ? COLORS.red : COLORS.green, fontFamily: SERIF }} className="text-2xl font-bold">{fmtMoney(farmer.balance)}</div>
        </div>

        {farmer.phone && (
          <a href={whatsappLink(farmer.phone, msg)} target="_blank" rel="noreferrer" className="mb-3 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-semibold" style={{ background: COLORS.green, color: '#fff' }}>
            <MessageCircle size={16} /> WhatsApp पर बकाया भेजें
          </a>
        )}

        <Field label="अगली तारीख / रिमाइंडर">
          <input type="date" value={farmer.dueDate || ''} onChange={(e) => onUpdateFarmer({ dueDate: e.target.value })} style={inputStyle} />
        </Field>

        <Field label="मोबाइल नंबर">
          <input value={farmer.phone || ''} onChange={(e) => onUpdateFarmer({ phone: e.target.value })} style={inputStyle} inputMode="numeric" />
        </Field>

        {/* Add entry */}
        <div className="rounded-lg p-3 mb-3" style={{ background: COLORS.card, border: `1px solid ${COLORS.line}` }}>
          <div className="font-semibold mb-2" style={{ color: COLORS.ink }}>नई एंट्री जोड़ें</div>
          <div className="flex gap-2 mb-2">
            <button onClick={() => setType('due')} className="flex-1 py-2 rounded-lg text-sm font-semibold" style={{ background: type === 'due' ? COLORS.red : '#fff', color: type === 'due' ? '#fff' : COLORS.red, border: `1px solid ${COLORS.red}` }}>उधार दिया (+)</button>
            <button onClick={() => setType('paid')} className="flex-1 py-2 rounded-lg text-sm font-semibold" style={{ background: type === 'paid' ? COLORS.green : '#fff', color: type === 'paid' ? '#fff' : COLORS.green, border: `1px solid ${COLORS.green}` }}>पैसा मिला (-)</button>
          </div>
          <Field label="राशि">
            <input value={amount} onChange={(e) => setAmount(e.target.value)} style={inputStyle} inputMode="decimal" placeholder="0" />
          </Field>
          <Field label="तारीख">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={inputStyle} />
          </Field>
          <Field label="नोट (वैकल्पिक)">
            <input value={note} onChange={(e) => setNote(e.target.value)} style={inputStyle} placeholder="जैसे: बीज, खाद, नकद..." />
          </Field>
          <button onClick={submit} className="w-full py-2 rounded-lg font-semibold" style={{ background: COLORS.ink, color: COLORS.card }}>जोड़ें</button>
        </div>

        {/* History */}
        <div className="font-semibold mb-2" style={{ color: COLORS.ink }}>लेन-देन इतिहास</div>
        {sorted.length === 0 ? (
          <div className="text-sm text-center py-6" style={{ color: COLORS.inkSoft }}>अभी कोई एंट्री नहीं है</div>
        ) : (
          <div className="space-y-2 mb-4">
            {sorted.map((t) => (
              <div key={t.id} className="rounded-lg p-2.5 flex items-center justify-between" style={{ background: COLORS.card, border: `1px solid ${COLORS.line}` }}>
                <div className="min-w-0">
                  <div className="text-sm" style={{ color: COLORS.ink }}>{t.note || (t.type === 'due' ? 'उधार दिया' : 'पैसा मिला')}</div>
                  <div className="text-xs" style={{ color: COLORS.inkSoft }}>{fmtDate(t.date)}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0 ml-2">
                  <div style={{ color: t.type === 'due' ? COLORS.red : COLORS.green, fontFamily: SERIF }} className="font-bold">
                    {t.type === 'due' ? '+' : '-'}{fmtMoney(t.amount)}
                  </div>
                  <button onClick={() => onDeleteTxn(t.id)}><Trash2 size={14} color={COLORS.inkSoft} /></button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Delete farmer */}
        {!confirmDelete ? (
          <button onClick={() => setConfirmDelete(true)} className="w-full py-2 rounded-lg text-sm font-semibold mb-6" style={{ color: COLORS.red, border: `1px solid ${COLORS.red}`, background: 'transparent' }}>
            यह खाता हटाएं
          </button>
        ) : (
          <div className="rounded-lg p-3 mb-6" style={{ border: `1px solid ${COLORS.red}` }}>
            <div className="text-sm mb-2" style={{ color: COLORS.ink }}>क्या आप वाकई इस खाते को पूरी तरह हटाना चाहते हैं? यह वापस नहीं होगा।</div>
            <div className="flex gap-2">
              <button onClick={onDeleteFarmer} className="flex-1 py-2 rounded-lg text-sm font-semibold" style={{ background: COLORS.red, color: '#fff' }}>हाँ, हटाएं</button>
              <button onClick={() => setConfirmDelete(false)} className="flex-1 py-2 rounded-lg text-sm font-semibold" style={{ border: `1px solid ${COLORS.line}`, color: COLORS.ink }}>रद्द करें</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- Business Switch Modal ----------
function BizSwitchModal({ businesses, currentBizId, onSelect, onAdd, onClose }) {
  const [newName, setNewName] = useState('');
  return (
    <ModalShell title="व्यापार चुनें" onClose={onClose}>
      <div className="space-y-2 mb-4">
        {businesses.map((b) => (
          <button key={b.id} onClick={() => onSelect(b.id)} className="w-full text-left rounded-lg p-3 flex items-center justify-between" style={{ background: b.id === currentBizId ? COLORS.ink : COLORS.card, color: b.id === currentBizId ? COLORS.card : COLORS.ink, border: `1px solid ${COLORS.line}` }}>
            <span className="flex items-center gap-2"><Building2 size={16} />{b.name}</span>
            {b.id === currentBizId && <span className="text-xs">चयनित</span>}
          </button>
        ))}
      </div>
      <Field label="नया व्यापार जोड़ें">
        <div className="flex gap-2">
          <input value={newName} onChange={(e) => setNewName(e.target.value)} style={inputStyle} placeholder="जैसे: दूसरी दुकान" />
          <button onClick={() => { if (newName.trim()) { onAdd(newName.trim()); setNewName(''); } }} className="px-4 rounded-lg font-semibold" style={{ background: COLORS.ink, color: COLORS.card }}>जोड़ें</button>
        </div>
      </Field>
    </ModalShell>
  );
}

// ---------- Modal shell ----------
function ModalShell({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-30 flex items-end sm:items-center justify-center" style={{ background: 'rgba(42,52,71,0.4)' }}>
      <div className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl p-4" style={{ background: COLORS.paper }}>
        <div className="flex items-center justify-between mb-3">
          <div style={{ fontFamily: SERIF, color: COLORS.ink }} className="text-lg font-bold">{title}</div>
          <button onClick={onClose}><X size={20} color={COLORS.inkSoft} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
