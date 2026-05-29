import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  doc, 
  setDoc, 
  onSnapshot,
  query
} from 'firebase/firestore';
import { 
  getAuth, 
  signInAnonymously, 
  onAuthStateChanged,
  signInWithCustomToken
} from 'firebase/auth';
import { 
  CheckCircle, 
  Circle, 
  AlertCircle, 
  BookOpen, 
  Activity,
  X,
  Link as LinkIcon,
  PlusCircle,
  ExternalLink,
  Trash2,
  Edit2,
  Calendar,
  User,
  Star,
  MessageSquare,
  Clock,
  PieChart,
  Timer,
  AlertTriangle,
  ChevronRight,
  ClipboardList,
  Download
} from 'lucide-react';

// Firebase configuration initialization
const firebaseConfig = JSON.parse(__firebase_config);
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'respiratory-edu-app';

const CATEGORY_1 = [
  "PB980", "C6", "T-60", "V-60", "servo-n", "SLE6000", 
  "トリロジーO2", "トリロジーEVO", "パラパック200", 
  "Airvo", "プレシジョンフロー", "その他", "トラブル・アラーム", 
  "事務作業", "搬送"
];

const SKILLS_MAP = {
  "DEFAULT_DEVICE": [
    { id: "d1", label: "回路作成・点検", detail: "回路が組めて、返却貸出点検が出来る" },
    { id: "d2", label: "立ち上げ・装着", detail: "機器を立ち上げ、設定変更等の操作が出来、患者に装着が出来る" },
    { id: "d3", label: "モード理解", detail: "臨床で使用するモードについて理解している" },
    { id: "d4", label: "使用中点検", detail: "使用中点検が出来る" }
  ],
  "その他": [
    { id: "o1", label: "PB980 NHFモード", detail: "PB980のNHFモードが使用出来る" },
    { id: "o2", label: "BVMの扱い", detail: "BVMの扱い" },
    { id: "o3", label: "酸素ボンベ計算", detail: "酸素ボンベの残量計算が出来る" },
    { id: "o4", label: "自動カフ圧計", detail: "自動カフ圧計の扱い" },
    { id: "o5", label: "小児NPPV", detail: "小児NPPV使用" },
    { id: "o6", label: "リーク許容値把握", detail: "リーク許容値の把握(V60/トリロジーO2・EVO)" },
    { id: "o7", label: "換気モード基礎", detail: "VCとPCの違い、DCV、A/CMV SIMV SPONTの違い" },
    { id: "o8", label: "VC+/CMV+利害得失", detail: "VC+ CMV+のメリット・デメリット" },
    { id: "o9", label: "MR850設定", detail: "加温加湿器MR850のマニュアル設定" },
    { id: "o10", label: "回路交換", detail: "回路交換(PB980 C6)" },
    { id: "o11", label: "インスピロン", detail: "インスピロン(加湿・小児喘息)" },
    { id: "o12", label: "エアロジェンネブ", detail: "エアロジェンネブライザー" },
    { id: "o13", label: "移動介助", detail: "移動介助(挿管・NPPV・NHF)" },
    { id: "o14", label: "ナースコール連動", detail: "ナースコール連動" }
  ],
  "トラブル・アラーム": [
    { id: "t1", label: "低分時アラーム", detail: "低分時アラームの対応が出来る" },
    { id: "t2", label: "高圧アラーム", detail: "高圧アラームの対応が出来る" },
    { id: "t3", label: "無呼吸対応", detail: "SPONTモード 夜中 無呼吸アラーム頻回対応" },
    { id: "t4", label: "VC+/CMV+アラーム", detail: "①一回換気量未達成、②吸気圧下限アラーム対応" },
    { id: "t5", label: "回路結露トラブル", detail: "回路に結露が多い時のトラブル" },
    { id: "t6", label: "MR850トラブル", detail: "加温加湿器MR850のトラブル対応" },
    { id: "t7", label: "30秒ルール", detail: "30秒ルール" }
  ],
  "事務作業": [
    { id: "j1", label: "VAPの入力", detail: "VAPの入力作業" },
    { id: "j2", label: "点検表・スキャン", detail: "使用中点検表の処理・電カルスキャン" }
  ],
  "搬送": [
    { id: "h1", label: "成人：挿管", detail: "成人：挿管搬送" },
    { id: "h2", label: "成人：マスク", detail: "成人：マスク搬送" },
    { id: "h3", label: "新生児：挿管", detail: "新生児：挿管搬送" },
    { id: "h4", label: "新生児：マスク", detail: "新生児：マスク搬送" }
  ]
};

const RATING_OPTIONS = ["0", "1", "2", "2.5", "3", "4"];

// Time Step Options (15 minutes interval)
const HOURS = Array.from({ length: 24 }, (_, i) => i.toString().padStart(2, '0'));
const MINUTES = ["00", "15", "30", "45"];

export default function App() {
  const [user, setUser] = useState(null);
  const [viewMode, setViewMode] = useState('skills'); 
  const [activeCategory, setActiveCategory] = useState(CATEGORY_1[0]);
  const [skillsData, setSkillsData] = useState({});
  const [loading, setLoading] = useState(true);

  // Modal State
  const [editingSkill, setEditingSkill] = useState(null); 
  const [isEditMode, setIsEditMode] = useState(false);
  const [targetTimestamp, setTargetTimestamp] = useState(null);
  
  // Delete Confirmation State
  const [deleteConfirmation, setDeleteConfirmation] = useState(null);

  // Helper to get local date string (YYYY-MM-DD)
  const getTodayString = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const [newRecord, setNewRecord] = useState({
    date: getTodayString(),
    startH: "09",
    startM: "00",
    endH: "09",
    endM: "30",
    instructor: "",
    notes: "",
    futureNotes: "",
    refUrl: "",
    rating: "1" 
  });

  // Auth Initialization
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error("Auth error:", err);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
    });
    return () => unsubscribe();
  }, []);

  // Data Sync
  useEffect(() => {
    if (!user) return;
    const q = collection(db, 'artifacts', appId, 'users', user.uid, 'progress');
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = {};
      snapshot.forEach(doc => {
        data[doc.id] = doc.data();
      });
      setSkillsData(data);
      setLoading(false);
    }, (err) => {
      console.error("Firestore sync error:", err);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [user]);

  const updateSkillStatus = async (skillId, currentStatus) => {
    if (!user) return;
    const nextStatus = (currentStatus + 1) % 3;
    const docId = `${activeCategory}_${skillId}`.replace(/\//g, '-');
    const docRef = doc(db, 'artifacts', appId, 'users', user.uid, 'progress', docId);
    
    const existing = skillsData[docId] || { history: [] };
    
    try {
      await setDoc(docRef, {
        ...existing,
        category: activeCategory,
        skillId: skillId,
        status: nextStatus,
        updatedAt: Date.now()
      });
    } catch (err) {
      console.error("Failed to update status:", err);
    }
  };

  const openAddModal = (cat, id) => {
    setIsEditMode(false);
    setTargetTimestamp(null);
    setEditingSkill({ cat, id });
    setNewRecord({
      date: getTodayString(),
      startH: "09",
      startM: "00",
      endH: "09",
      endM: "30",
      instructor: "",
      notes: "",
      futureNotes: "",
      refUrl: "",
      rating: "1"
    });
  };

  const openEditModal = (cat, id, record) => {
    setIsEditMode(true);
    setTargetTimestamp(record.timestamp);
    setEditingSkill({ cat, id });
    
    const [sH, sM] = record.startTime ? record.startTime.split(':') : ["09", "00"];
    const [eH, eM] = record.endTime ? record.endTime.split(':') : ["09", "30"];

    setNewRecord({
      date: record.date,
      startH: sH,
      startM: sM,
      endH: eH,
      endM: eM,
      instructor: record.instructor || "",
      notes: record.notes || "",
      futureNotes: record.futureNotes || "",
      refUrl: record.refUrl || "",
      rating: record.rating || "1"
    });
  };

  const handleSaveRecord = async (e) => {
    e.preventDefault();
    if (!user || !editingSkill) return;
    
    const docId = `${editingSkill.cat}_${editingSkill.id}`.replace(/\//g, '-');
    const docRef = doc(db, 'artifacts', appId, 'users', user.uid, 'progress', docId);
    
    const startHVal = parseInt(newRecord.startH);
    const startMVal = parseInt(newRecord.startM);
    const endHVal = parseInt(newRecord.endH);
    const endMVal = parseInt(newRecord.endM);
    
    let duration = (endHVal * 60 + endMVal) - (startHVal * 60 + startMVal);
    if (duration < 0) duration += 1440; 

    const existing = skillsData[docId] || { history: [], status: 1 };
    let updatedHistory = [...(existing.history || [])];

    const recordData = {
      ...newRecord,
      startTime: `${newRecord.startH}:${newRecord.startM}`,
      endTime: `${newRecord.endH}:${newRecord.endM}`,
      durationMinutes: duration,
    };

    if (isEditMode && targetTimestamp) {
      updatedHistory = updatedHistory.map(h => 
        h.timestamp === targetTimestamp 
          ? { ...h, ...recordData } 
          : h
      );
    } else {
      const recordWithMeta = {
        ...recordData,
        timestamp: Date.now(),
        skillLabel: (SKILLS_MAP[editingSkill.cat] || SKILLS_MAP["DEFAULT_DEVICE"]).find(s => s.id === editingSkill.id)?.label,
        category: editingSkill.cat
      };
      updatedHistory.push(recordWithMeta);
    }
    
    try {
      await setDoc(docRef, {
        ...existing,
        category: editingSkill.cat,
        skillId: editingSkill.id,
        history: updatedHistory,
        updatedAt: Date.now(),
        status: existing.status === 0 ? 1 : existing.status
      });
      setEditingSkill(null);
      setIsEditMode(false);
      setTargetTimestamp(null);
    } catch (err) {
      console.error("Save record error:", err);
    }
  };

  const confirmDelete = async () => {
    if (!user || !deleteConfirmation) return;
    const { category, skillId, timestamp } = deleteConfirmation;
    
    const docId = `${category}_${skillId}`.replace(/\//g, '-');
    const docRef = doc(db, 'artifacts', appId, 'users', user.uid, 'progress', docId);
    const existing = skillsData[docId];
    if (!existing || !existing.history) return;

    const updatedHistory = existing.history.filter(h => h.timestamp !== timestamp);
    try {
      await setDoc(docRef, { ...existing, history: updatedHistory, updatedAt: Date.now() });
      setDeleteConfirmation(null);
    } catch (err) {
      console.error("Delete record error:", err);
    }
  };

  const getSkillRecord = (category, skillId) => {
    const docId = `${category}_${skillId}`.replace(/\//g, '-');
    return skillsData[docId] || { status: 0, history: [] };
  };

  const getCategorySkills = (cat) => SKILLS_MAP[cat] || SKILLS_MAP["DEFAULT_DEVICE"];

  const stats = useMemo(() => {
    const allSkills = [];
    CATEGORY_1.forEach(cat => {
      getCategorySkills(cat).forEach(skill => {
        allSkills.push({ ...skill, category: cat });
      });
    });

    const history = [];
    let totalMinutes = 0;
    let statusCounts = { 0: 0, 1: 0, 2: 0 };

    allSkills.forEach(s => {
      const rec = getSkillRecord(s.category, s.id);
      statusCounts[rec.status || 0]++;
      if (rec.history) {
        rec.history.forEach(h => {
          history.push({ ...h, skillId: s.id, category: s.category });
          totalMinutes += (h.durationMinutes || 0);
        });
      }
    });

    const progressPercent = allSkills.length > 0 ? Math.round((statusCounts[2] / allSkills.length) * 100) : 0;
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;

    return { 
      totalMinutes, 
      hours, 
      mins, 
      statusCounts, 
      progressPercent, 
      totalSkills: allSkills.length,
      allHistory: history.sort((a, b) => b.timestamp - a.timestamp)
    };
  }, [skillsData]);

  // Export CSV Function
  const exportToCSV = () => {
    if (stats.allHistory.length === 0) return;

    const headers = ["実施日", "開始時間", "終了時間", "時間(分)", "カテゴリー", "教育項目", "指導者", "本人評価", "実施内容メモ", "今後の予定・理解度チェック", "参考文献URL"];
    
    const rows = stats.allHistory.map(h => [
      h.date,
      h.startTime,
      h.endTime,
      h.durationMinutes,
      h.category,
      h.skillLabel,
      h.instructor || "",
      h.rating || "",
      `"${(h.notes || "").replace(/"/g, '""')}"`,
      `"${(h.futureNotes || "").replace(/"/g, '""')}"`,
      h.refUrl || ""
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map(r => r.join(","))
    ].join("\n");

    // Add BOM for Excel Japanese encoding (UTF-8 with BOM)
    const bom = new Uint8Array([0xEF, 0xBB, 0xBF]);
    const blob = new Blob([bom, csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `respiratory_education_export_${getTodayString()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) return (
    <div className="flex items-center justify-center h-screen bg-slate-50">
      <div className="text-center">
        <Activity className="w-12 h-12 animate-spin text-indigo-600 mx-auto mb-4" />
        <p className="text-slate-500 font-bold">データを読み込み中...</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 pb-24 font-sans text-slate-900">
      <header className="bg-slate-900 text-white shadow-md sticky top-0 z-20">
        <div className="max-w-6xl mx-auto p-4 flex justify-between items-center">
          <h1 className="text-xl font-bold flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-indigo-400" />
            呼吸器教育管理
          </h1>
          <nav className="flex bg-slate-800 p-1 rounded-xl">
            <button onClick={() => setViewMode('skills')} className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors ${viewMode === 'skills' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-slate-200'}`}>入力</button>
            <button onClick={() => setViewMode('dashboard')} className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors ${viewMode === 'dashboard' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-slate-200'}`}>分析</button>
          </nav>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-4">
        {viewMode === 'skills' ? (
          <div className="max-w-4xl mx-auto">
            <section className="mb-6 overflow-x-auto pb-2 flex gap-2 no-scrollbar">
              {CATEGORY_1.map(cat => (
                <button 
                  key={cat} 
                  onClick={() => setActiveCategory(cat)} 
                  className={`px-4 py-2 rounded-xl text-sm font-bold border-2 whitespace-nowrap transition-all ${activeCategory === cat ? "bg-indigo-600 border-indigo-600 text-white shadow-md" : "bg-white border-slate-200 text-slate-600 hover:border-indigo-300"}`}
                >
                  {cat}
                </button>
              ))}
            </section>

            <div className="grid grid-cols-1 gap-4">
              {getCategorySkills(activeCategory).map((skill) => {
                const record = getSkillRecord(activeCategory, skill.id);
                return (
                  <div key={skill.id} className={`bg-white rounded-2xl border-2 p-4 flex flex-col gap-4 shadow-sm transition-all ${record.status === 2 ? "border-emerald-100 bg-emerald-50/20" : record.status === 1 ? "border-amber-100 bg-amber-50/20" : "border-slate-100"}`}>
                    <div className="flex items-center gap-4">
                      <div 
                        onClick={() => updateSkillStatus(skill.id, record.status)} 
                        className={`flex-shrink-0 w-12 h-12 rounded-2xl flex items-center justify-center cursor-pointer transition-all active:scale-90 ${record.status === 2 ? "bg-emerald-500 text-white shadow-lg shadow-emerald-200" : record.status === 1 ? "bg-amber-500 text-white shadow-lg shadow-amber-200" : "bg-slate-100 text-slate-300"}`}
                      >
                        {record.status === 2 ? <CheckCircle /> : record.status === 1 ? <AlertCircle /> : <Circle />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold truncate text-slate-800">{skill.label}</h3>
                        <p className="text-xs text-slate-500">{skill.detail}</p>
                      </div>
                      <button 
                        onClick={() => openAddModal(activeCategory, skill.id)} 
                        className="p-2.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-colors"
                      >
                        <PlusCircle />
                      </button>
                    </div>

                    {record.history && record.history.length > 0 && (
                      <div className="pt-3 border-t border-slate-100 space-y-2">
                        {record.history.slice().reverse().map((h, i) => (
                          <div 
                            key={h.timestamp || i} 
                            onClick={() => openEditModal(activeCategory, skill.id, h)}
                            className="bg-slate-50/80 rounded-xl p-3 text-xs border border-slate-100 group cursor-pointer hover:bg-white hover:border-indigo-200 hover:shadow-md transition-all"
                          >
                            <div className="flex justify-between mb-2 text-slate-500 font-bold uppercase text-[9px]">
                              <span className="flex items-center gap-1"><Calendar className="w-3 h-3"/> {h.date} | <Clock className="w-3 h-3 ml-1"/> {h.startTime}-{h.endTime} ({h.durationMinutes}分)</span>
                              <span className="bg-white px-2 py-0.5 rounded-full border border-slate-200 text-indigo-600">指導: {h.instructor || "不明"}</span>
                            </div>
                            <div className="flex justify-between items-start">
                              <div className="flex-1 pr-4 space-y-2">
                                <div>
                                  {h.notes ? <p className="text-slate-700 italic leading-relaxed">"{h.notes}"</p> : <p className="text-slate-400 italic">実施内容メモなし</p>}
                                </div>
                                {h.futureNotes && (
                                  <div className="bg-white/50 p-2 rounded-lg border border-slate-200 text-slate-600">
                                    <div className="text-[8px] font-black uppercase text-indigo-400 mb-0.5 flex items-center gap-1"><ClipboardList className="w-2.5 h-2.5" /> 教育予定内容・後日、理解度チェック</div>
                                    <p className="text-[10px] italic leading-tight">"{h.futureNotes}"</p>
                                  </div>
                                )}
                              </div>
                              <div className="flex items-center gap-1 flex-shrink-0">
                                <span className="bg-amber-100 text-amber-700 px-2 py-1 rounded font-black flex items-center gap-1 mr-2">
                                  <Star className="w-3 h-3 fill-amber-700" /> {h.rating}
                                </span>
                                <button 
                                  onClick={(e) => { e.stopPropagation(); setDeleteConfirmation({ category: activeCategory, skillId: skill.id, timestamp: h.timestamp, label: skill.label, date: h.date }); }} 
                                  className="text-slate-300 hover:text-red-500 p-1.5 hover:bg-red-50 rounded-lg transition-all"
                                  title="削除"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                            {h.refUrl && (
                              <div className="mt-3 inline-flex items-center gap-2 text-indigo-600 hover:text-indigo-800 font-bold bg-white px-3 py-1.5 rounded-lg border border-indigo-100 transition-colors">
                                <LinkIcon className="w-3 h-3"/> 資料
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* 統計サマリー */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 bg-indigo-100 text-indigo-600 rounded-2xl flex items-center justify-center mb-3">
                  <PieChart className="w-6 h-6" />
                </div>
                <div className="text-3xl font-black text-slate-900">{stats.progressPercent}%</div>
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">全体の進捗率</div>
              </div>
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mb-3">
                  <Timer className="w-6 h-6" />
                </div>
                <div className="text-2xl font-black text-slate-900">{stats.hours}時間{stats.mins}分</div>
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">合計教育時間</div>
              </div>
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col items-center justify-center col-span-1 md:col-span-2">
                <div className="flex gap-4 w-full justify-around mb-4">
                  <div className="text-center">
                    <div className="text-2xl font-black text-slate-300">{stats.statusCounts[0]}</div>
                    <div className="text-[9px] font-black text-slate-400 uppercase">未着手</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-black text-amber-500">{stats.statusCounts[1]}</div>
                    <div className="text-[9px] font-black text-amber-500 uppercase">練習中</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-black text-emerald-500">{stats.statusCounts[2]}</div>
                    <div className="text-[9px] font-black text-emerald-500 uppercase">習得済み</div>
                  </div>
                </div>
                <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden flex">
                    <div className="bg-emerald-500 h-full transition-all" style={{ width: `${(stats.statusCounts[2]/stats.totalSkills)*100}%` }} />
                    <div className="bg-amber-400 h-full transition-all" style={{ width: `${(stats.statusCounts[1]/stats.totalSkills)*100}%` }} />
                </div>
              </div>
            </div>

            {/* 教育実施履歴一覧 */}
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
               <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                  <h3 className="font-black text-lg flex items-center gap-2"><Calendar className="text-indigo-600 w-5 h-5" /> 全教育履歴</h3>
                  <button 
                    onClick={exportToCSV}
                    disabled={stats.allHistory.length === 0}
                    className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white px-4 py-2 rounded-xl text-sm font-bold shadow-lg shadow-emerald-100 transition-all active:scale-95"
                  >
                    <Download className="w-4 h-4" />
                    CSVエクスポート
                  </button>
               </div>
               <div className="overflow-x-auto">
                 <table className="w-full text-left border-collapse min-w-[900px]">
                    <thead className="bg-slate-50/80">
                      <tr>
                        <th className="p-4 text-[11px] font-black text-slate-400 uppercase tracking-wider border-b">実施日</th>
                        <th className="p-4 text-[11px] font-black text-slate-400 uppercase tracking-wider border-b">時間</th>
                        <th className="p-4 text-[11px] font-black text-slate-400 uppercase tracking-wider border-b">教育項目</th>
                        <th className="p-4 text-[11px] font-black text-slate-400 uppercase tracking-wider border-b text-center">評価</th>
                        <th className="p-4 text-[11px] font-black text-slate-400 uppercase tracking-wider border-b">指導者</th>
                        <th className="p-4 text-[11px] font-black text-slate-400 uppercase tracking-wider border-b">操作</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {stats.allHistory.length > 0 ? (
                        stats.allHistory.map((item, idx) => (
                          <tr 
                            key={item.timestamp || idx} 
                            onClick={() => { setViewMode('skills'); setActiveCategory(item.category); openEditModal(item.category, item.skillId, item); }}
                            className="hover:bg-indigo-50/50 transition-colors cursor-pointer"
                          >
                            <td className="p-4 text-xs font-bold whitespace-nowrap text-slate-600">{item.date}</td>
                            <td className="p-4 text-xs font-bold whitespace-nowrap">
                              <div className="flex items-center gap-1.5 text-slate-400">
                                <Clock className="w-3 h-3" />
                                <span>{item.startTime} - {item.endTime}</span>
                                <span className="bg-indigo-50 text-indigo-600 px-1.5 py-0.5 rounded text-[10px]">({item.durationMinutes}分)</span>
                              </div>
                            </td>
                            <td className="p-4">
                              <div className="text-[9px] text-slate-400 font-black uppercase tracking-tighter">{item.category}</div>
                              <div className="text-xs font-black text-slate-800">{item.skillLabel}</div>
                            </td>
                            <td className="p-4 text-center">
                              <div className="inline-flex items-center gap-1 bg-amber-50 text-amber-700 px-2 py-1 rounded-lg text-xs font-black border border-amber-100">
                                <Star className="w-3 h-3 fill-amber-700" /> {item.rating}
                              </div>
                            </td>
                            <td className="p-4 text-xs font-bold text-indigo-600">{item.instructor || "-"}</td>
                            <td className="p-4" onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center gap-2">
                                <button onClick={() => setDeleteConfirmation({ category: item.category, skillId: item.skillId, timestamp: item.timestamp, label: item.skillLabel, date: item.date })} className="p-1.5 hover:bg-red-50 text-slate-300 hover:text-red-500 rounded transition-all"><Trash2 className="w-4 h-4"/></button>
                                <ChevronRight className="w-4 h-4 text-slate-300" />
                              </div>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr><td colSpan="6" className="p-16 text-center text-slate-400 italic">記録がありません。</td></tr>
                      )}
                    </tbody>
                 </table>
               </div>
            </div>
          </div>
        )}
      </main>

      {/* Input/Edit Modal */}
      {editingSkill && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200">
            <div className="bg-indigo-600 p-6 text-white flex justify-between items-center flex-shrink-0">
              <div>
                <h3 className="text-xl font-black">{isEditMode ? "記録を編集" : "教育記録の作成"}</h3>
                <p className="text-indigo-200 text-[10px] font-bold uppercase tracking-widest mt-0.5">{editingSkill.cat} / { (SKILLS_MAP[editingSkill.cat] || SKILLS_MAP["DEFAULT_DEVICE"]).find(s => s.id === editingSkill.id)?.label }</p>
              </div>
              <button onClick={() => setEditingSkill(null)} className="p-2 hover:bg-white/10 rounded-full transition-colors"><X className="w-6 h-6" /></button>
            </div>
            
            <form onSubmit={handleSaveRecord} className="p-6 space-y-5 overflow-y-auto">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">実施日</label>
                <input type="date" required className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-3 text-sm font-bold focus:ring-4 focus:ring-indigo-100 outline-none transition-all" value={newRecord.date} onChange={(e) => setNewRecord({ ...newRecord, date: e.target.value })} />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase ml-1">開始時間</label>
                  <div className="flex gap-2">
                    <select className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl p-3 text-sm font-bold focus:ring-4 focus:ring-indigo-100 outline-none" value={newRecord.startH} onChange={(e) => setNewRecord({...newRecord, startH: e.target.value})}>
                      {HOURS.map(h => <option key={h} value={h}>{h}時</option>)}
                    </select>
                    <select className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl p-3 text-sm font-bold focus:ring-4 focus:ring-indigo-100 outline-none" value={newRecord.startM} onChange={(e) => setNewRecord({...newRecord, startM: e.target.value})}>
                      {MINUTES.map(m => <option key={m} value={m}>{m}分</option>)}
                    </select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase ml-1">終了時間</label>
                  <div className="flex gap-2">
                    <select className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl p-3 text-sm font-bold focus:ring-4 focus:ring-indigo-100 outline-none" value={newRecord.endH} onChange={(e) => setNewRecord({...newRecord, endH: e.target.value})}>
                      {HOURS.map(h => <option key={h} value={h}>{h}時</option>)}
                    </select>
                    <select className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl p-3 text-sm font-bold focus:ring-4 focus:ring-indigo-100 outline-none" value={newRecord.endM} onChange={(e) => setNewRecord({...newRecord, endM: e.target.value})}>
                      {MINUTES.map(m => <option key={m} value={m}>{m}分</option>)}
                    </select>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">指導者</label>
                <div className="relative">
                  <input type="text" placeholder="氏名を入力" className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-3 pl-10 text-sm font-bold focus:ring-4 focus:ring-indigo-100 outline-none" value={newRecord.instructor} onChange={(e) => setNewRecord({ ...newRecord, instructor: e.target.value })} />
                  <User className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-300" />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">実施内容・メモ</label>
                <textarea placeholder="今回実施した内容やアドバイス" className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-sm font-bold h-24 resize-none focus:ring-4 focus:ring-indigo-100 outline-none" value={newRecord.notes} onChange={(e) => setNewRecord({ ...newRecord, notes: e.target.value })} />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">教育予定内容・後日、理解度チェック</label>
                <textarea placeholder="今後の予定、復習したい内容、次回チェックが必要な項目など" className="w-full bg-amber-50/30 border border-amber-100 rounded-2xl p-4 text-sm font-bold h-24 resize-none focus:ring-4 focus:ring-amber-100 outline-none" value={newRecord.futureNotes} onChange={(e) => setNewRecord({ ...newRecord, futureNotes: e.target.value })} />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">参考文献 URL</label>
                <div className="relative">
                  <input type="url" placeholder="https://..." className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-3 pl-10 text-sm font-bold focus:ring-4 focus:ring-indigo-100 outline-none" value={newRecord.refUrl} onChange={(e) => setNewRecord({ ...newRecord, refUrl: e.target.value })} />
                  <LinkIcon className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-300" />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase ml-1">本人評価</label>
                <div className="flex flex-wrap gap-2">
                  {RATING_OPTIONS.map(opt => (
                    <button key={opt} type="button" onClick={() => setNewRecord({ ...newRecord, rating: opt })} className={`px-4 py-2 rounded-xl text-sm font-black transition-all border-2 ${newRecord.rating === opt ? 'bg-amber-500 border-amber-500 text-white shadow-md' : 'bg-slate-50 border-slate-100 text-slate-400 hover:border-amber-200'}`}>{opt}</button>
                  ))}
                </div>
              </div>

              <div className="flex gap-4 pt-4 sticky bottom-0 bg-white pb-2">
                <button type="button" onClick={() => setEditingSkill(null)} className="flex-1 bg-slate-100 text-slate-500 font-bold py-4 rounded-2xl hover:bg-slate-200 transition-colors">キャンセル</button>
                <button type="submit" className="flex-1 bg-indigo-600 text-white font-black py-4 rounded-2xl shadow-xl shadow-indigo-100 hover:bg-indigo-700 active:scale-95 transition-all">保存する</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmation && (
        <div className="fixed inset-0 bg-slate-900/90 backdrop-blur-md z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-8 text-center">
              <div className="w-20 h-20 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-6">
                <AlertTriangle className="w-10 h-10" />
              </div>
              <h3 className="text-xl font-black text-slate-900 mb-2">記録を削除しますか？</h3>
              <p className="text-sm text-slate-500 font-bold mb-6 px-4">
                「{deleteConfirmation.label}」の記録（{deleteConfirmation.date}）を削除しようとしています。この操作は取り消せません。
              </p>
              <div className="flex flex-col gap-3">
                <button 
                  onClick={confirmDelete} 
                  className="w-full bg-red-500 text-white font-black py-4 rounded-2xl shadow-lg shadow-red-100 hover:bg-red-600 active:scale-95 transition-all"
                >
                  削除を実行する
                </button>
                <button 
                  onClick={() => setDeleteConfirmation(null)} 
                  className="w-full bg-slate-100 text-slate-500 font-bold py-4 rounded-2xl hover:bg-slate-200 transition-colors"
                >
                  キャンセル
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}