import React, { useState, useEffect, useMemo } from 'react';
import {
  Calculator, Settings as SettingsIcon, Save, Trash2, AlertCircle, TrendingUp, Package,
  Zap, Clock, Download, History as HistoryIcon, CheckCircle2,
  X, Copy, Box, Printer, User, PieChart, CheckSquare, Square, DollarSign, 
  Percent, PlusCircle, Database, MinusCircle, Plus, LogOut, Key, Mail, Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Settings, Project, Filament, HistoryItem } from './types';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut,
  User as FirebaseUser,
  onAuthStateChanged
} from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { doc, setDoc, updateDoc, deleteDoc, collection, onSnapshot } from 'firebase/firestore';

// --- Utilitários ---
const parseLocalFloat = (str: string | number): number => {
  if (typeof str === 'number') return str;
  if (!str || typeof str !== 'string' || str.trim() === '') return 0;
  return parseFloat(str.replace(',', '.'));
};

const parseSmartTime = (input: string | number): number => {
  if (!input) return 0;
  const str = input.toString().toLowerCase().replace(',', '.');
  if (str.includes(':')) {
    const [h, m] = str.split(':');
    return parseFloat(h) + (parseFloat(m) / 60);
  }
  let totalHours = 0;
  const matchH = str.match(/([\d.]+)h/);
  const matchM = str.match(/([\d.]+)m/);
  if (matchH) totalHours += parseFloat(matchH[1]);
  if (matchM) totalHours += parseFloat(matchM[1]) / 60;
  if (!matchH && !matchM) return parseFloat(str) || 0;
  return totalHours;
};

const parseSmartWeight = (input: string | number): number => {
  if (!input) return 0;
  const str = input.toString().toLowerCase().replace(',', '.');
  if (str.includes('kg')) return parseFloat(str.replace('kg', '')) * 1000;
  if (str.includes('g')) return parseFloat(str.replace('g', ''));
  return parseFloat(str) || 0;
};

const formatCurrency = (value: number): string => {
  if (isNaN(value) || value === null) return 'R$ 0,00';
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
};

// --- Componentes UI Modernizados ---
interface ToastProps {
  message: string;
  type: 'success' | 'error';
  onClose: () => void;
}

const Toast = ({ message, type, onClose }: ToastProps) => (
  <motion.div 
    initial={{ opacity: 0, y: 50 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: 20 }}
    className={`fixed bottom-6 right-6 p-4 rounded-2xl shadow-2xl border flex items-center gap-3 z-50 print:hidden backdrop-blur-md ${
      type === 'error' ? 'bg-red-50/95 border-red-200 text-red-800' : 'bg-emerald-50/95 border-emerald-200 text-emerald-800'
    }`}
  >
    {type === 'error' ? <AlertCircle size={20} /> : <CheckCircle2 size={20} />}
    <span className="font-semibold text-sm">{message}</span>
    <button onClick={onClose} className="opacity-70 hover:opacity-100 transition-opacity ml-2"><X size={16} /></button>
  </motion.div>
);

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}

const ConfirmModal = ({ isOpen, title, message, onConfirm, onCancel }: ConfirmModalProps) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 bg-slate-900/40 flex items-center justify-center p-4 z-50 print:hidden backdrop-blur-sm animate-fade-in">
      <motion.div 
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-white rounded-[2rem] p-8 max-w-sm w-full shadow-2xl border border-slate-100"
      >
        <h3 className="text-xl font-black mb-3 text-slate-800 tracking-tight">{title}</h3>
        <p className="text-slate-500 mb-8 leading-relaxed font-medium text-sm">{message}</p>
        <div className="flex gap-4">
          <button onClick={onCancel} className="flex-1 py-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 transition-colors font-bold text-slate-600 text-sm">Cancelar</button>
          <button onClick={onConfirm} className="flex-1 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 transition-colors font-bold text-white shadow-lg shadow-indigo-600/30 text-sm">Confirmar</button>
        </div>
      </motion.div>
    </div>
  );
};

interface PrintModalProps {
  isOpen: boolean;
  clientName: string;
  onChange: (value: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

const PrintModal = ({ isOpen, clientName, onChange, onConfirm, onCancel }: PrintModalProps) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 bg-slate-900/40 flex items-center justify-center p-4 z-50 print:hidden backdrop-blur-sm">
      <motion.div 
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-white rounded-[2rem] p-8 max-w-sm w-full shadow-2xl border border-slate-100"
      >
        <h3 className="text-xl font-black mb-2 text-slate-800 tracking-tight">Gerar Orçamento</h3>
        <p className="text-sm text-slate-500 mb-6 font-medium">Personalize o documento em PDF com o nome do cliente.</p>
        <div className="mb-8 relative group">
          <User size={20} className="absolute left-4 top-4 text-indigo-400 group-focus-within:text-indigo-600 transition-colors" />
          <input
            type="text"
            value={clientName}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Ex: Indústria XYZ"
            className="w-full pl-12 pr-4 py-4 bg-slate-50/50 border-2 border-slate-200 rounded-2xl focus:outline-none focus:border-indigo-500 focus:bg-white font-bold text-slate-700 transition-all text-sm"
          />
        </div>
        <div className="flex gap-4">
          <button onClick={onCancel} className="flex-1 py-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 transition-colors font-bold text-slate-600 text-sm">Cancelar</button>
          <button onClick={onConfirm} className="flex-1 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 transition-all font-bold text-white shadow-lg shadow-emerald-500/30 flex items-center justify-center gap-2 text-sm">
            <Printer size={18} /> Imprimir
          </button>
        </div>
      </motion.div>
    </div>
  );
};

interface SectionHeaderProps {
  title: string;
  icon: React.ComponentType<{ size: number; className?: string }>;
  description?: string;
}

const SectionHeader = ({ title, icon: Icon, description }: SectionHeaderProps) => (
  <div className="mb-5">
    <h2 className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-3">
      <div className="bg-gradient-to-br from-indigo-100 to-violet-100 p-2 rounded-xl text-indigo-600 shadow-sm border border-indigo-50"><Icon size={18} /></div>
      {title}
    </h2>
    {description && <p className="text-xs text-slate-500 mt-2 ml-11 font-medium">{description}</p>}
  </div>
);

interface CardProps {
  children: React.ReactNode;
  className?: string;
}

const Card = ({ children, className = "" }: CardProps) => (
  <div className={`bg-white/80 backdrop-blur-xl rounded-[2rem] shadow-xl shadow-slate-200/40 border border-white p-6 lg:p-8 transition-all ${className}`}>
    {children}
  </div>
);

interface InputFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (id: string, value: string) => void;
  placeholder?: string;
  suffix?: string;
  onBlur?: () => void;
  type?: string;
}

const InputField = ({ id, label, value, onChange, placeholder, suffix, onBlur, type = "text" }: InputFieldProps) => (
  <div className="flex flex-col gap-1.5 w-full">
    <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider ml-2">{label}</label>
    <div className="relative group">
      <input
        id={id}
        type={type}
        inputMode={type === "text" ? "decimal" : undefined}
        value={value}
        onChange={(e) => onChange(id, e.target.value)}
        onBlur={onBlur}
        placeholder={placeholder}
        className="w-full pl-4 pr-12 py-3.5 bg-slate-50/50 border-2 border-slate-100 rounded-2xl transition-all duration-300 font-bold text-slate-700 placeholder-slate-300 focus:outline-none focus:bg-white focus:border-indigo-400 focus:shadow-lg focus:shadow-indigo-100 hover:border-slate-300 text-sm"
      />
      {suffix && <span className="absolute right-4 top-3.5 text-slate-400 font-black text-sm pointer-events-none group-focus-within:text-indigo-500 transition-colors">{suffix}</span>}
    </div>
  </div>
);

// --- Presets ---
const MATERIAL_PRESETS = [
  { label: 'PLA', cost: '115.00' },
  { label: 'PETG', cost: '100.00' },
  { label: 'ABS', cost: '80.00' },
  { label: 'TPU', cost: '180.00' },
];

// --- Configurações Iniciais ---
const DEFAULT_SETTINGS: Settings = {
  consumo_watts: '150',
  custo_kwh: '1.25',
  valor_impressora: '6000.00',
  vida_util_horas: '4000',
  custo_filamento_padrao: '115.00',
  lucro_minimo_projeto: '15.00',
  valor_mao_obra: '25.00' 
};

const DEFAULT_PROJECT: Project = {
  id: null,
  nome: '',
  nome_cliente: '',
  quantidade_pecas: '1',
  gramas_filamento: '',
  horas_impressao: '',
  tempo_acabamento: '',
  custo_filamento_kg: '115.00',
  custo_outros: '',
  custo_embalagem: '',
  margem_lucro_percentual: '100',
  falha_risco_percentual: '10',
  venda_realizada: false
};

const DEFAULT_FILAMENT: Filament = {
  id: 0,
  type: 'PLA',
  colorName: 'Preto',
  colorHex: '#000000',
  initialWeight: '1000',
  currentWeight: '1000',
  cost: '115.00',
  supplier: ''
};

// --- Componente Principal ---
export default function App() {
  const [activeTab, setActiveTab] = useState<string>('calc');
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [project, setProject] = useState<Project>(DEFAULT_PROJECT);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [inventory, setInventory] = useState<Filament[]>([]);
  const [newFilament, setNewFilament] = useState<Filament>(DEFAULT_FILAMENT);
  const [deductAmounts, setDeductAmounts] = useState<Record<number, string>>({});

  // Auth States
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [submittingAuth, setSubmittingAuth] = useState<boolean>(false);

  // App feedback
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{ title: string; message: string; action: () => void } | null>(null);
  const [showPrintModal, setShowPrintModal] = useState<boolean>(false);

  // Listen to Authentication State Changes
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (loggedUser) => {
      setUser(loggedUser);
      setAuthLoading(false);
    });
    return () => unsubscribeAuth();
  }, []);

  // Sync state in real-time if authenticated
  useEffect(() => {
    if (!user) {
      // Clear data on logout
      setSettings(DEFAULT_SETTINGS);
      setProject(DEFAULT_PROJECT);
      setHistory([]);
      setInventory([]);
      return;
    }

    // Subscribe to User settings document
    const unsubSettings = onSnapshot(doc(db, 'users', user.uid), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setSettings({
          consumo_watts: data.consumo_watts ?? DEFAULT_SETTINGS.consumo_watts,
          custo_kwh: data.custo_kwh ?? DEFAULT_SETTINGS.custo_kwh,
          valor_impressora: data.valor_impressora ?? DEFAULT_SETTINGS.valor_impressora,
          vida_util_horas: data.vida_util_horas ?? DEFAULT_SETTINGS.vida_util_horas,
          custo_filamento_padrao: data.custo_filamento_padrao ?? DEFAULT_SETTINGS.custo_filamento_padrao,
          lucro_minimo_projeto: data.lucro_minimo_projeto ?? DEFAULT_SETTINGS.lucro_minimo_projeto,
          valor_mao_obra: data.valor_mao_obra ?? DEFAULT_SETTINGS.valor_mao_obra,
        });
      } else {
        // Boostrap the initial default settings
        setDoc(doc(db, 'users', user.uid), {
          userId: user.uid,
          email: user.email || '',
          ...DEFAULT_SETTINGS
        }).catch(err => handleFirestoreError(err, OperationType.CREATE, `users/${user!.uid}`));
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `users/${user!.uid}`);
    });

    // Subscribe to filaments list
    const unsubFilaments = onSnapshot(collection(db, 'users', user.uid, 'filaments'), (snapshot) => {
      const items: Filament[] = [];
      snapshot.forEach((snapDoc) => {
        items.push(snapDoc.data() as Filament);
      });
      setInventory(items);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `users/${user!.uid}/filaments`);
    });

    // Subscribe to projects history list
    const unsubProjects = onSnapshot(collection(db, 'users', user.uid, 'projects'), (snapshot) => {
      const items: HistoryItem[] = [];
      snapshot.forEach((snapDoc) => {
        items.push(snapDoc.data() as HistoryItem);
      });
      // Sort projects by newest calculations
      items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      setHistory(items);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `users/${user!.uid}/projects`);
    });

    return () => {
      unsubSettings();
      unsubFilaments();
      unsubProjects();
    };
  }, [user]);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  // Auth submissions
  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setAuthError('Preencha seu e-mail e sua senha de acesso.');
      return;
    }
    setSubmittingAuth(true);
    setAuthError(null);
    try {
      if (authMode === 'login') {
        await signInWithEmailAndPassword(auth, email, password);
        showToast('Bem-vindo de volta!');
      } else {
        await createUserWithEmailAndPassword(auth, email, password);
        showToast('Cadastro realizado com sucesso!');
      }
    } catch (err: any) {
      console.error(err);
      let errorText = err.message;
      if (err.code === 'auth/invalid-credential') {
        errorText = 'Credenciais incorretas. Verifique seu e-mail e senha.';
      } else if (err.code === 'auth/weak-password') {
        errorText = 'Sua senha deve ter pelo menos 6 caracteres.';
      } else if (err.code === 'auth/email-already-in-use') {
        errorText = 'Este e-mail já está sendo utilizado por outra conta.';
      } else if (err.code === 'auth/invalid-email') {
        errorText = 'O endereço de e-mail fornecido é inválido.';
      }
      setAuthError(errorText);
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleGoogleLogin = async () => {
    setSubmittingAuth(true);
    setAuthError(null);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      showToast('Login com Google concluído!');
    } catch (err: any) {
      console.error(err);
      if (err.code !== 'auth/popup-closed-by-user') {
        setAuthError(err.message);
      }
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      showToast('Sessão encerrada.');
    } catch (err: any) {
      showToast('Erro ao sair da conta.', 'error');
    }
  };

  // State Change Triggers with synchronous Firebase backup
  const handleSettingChange = async (id: string, val: string) => {
    setSettings(prev => ({ ...prev, [id]: val }));
    if (user) {
      try {
        await setDoc(doc(db, 'users', user.uid), {
          userId: user.uid,
          email: user.email || '',
          ...settings,
          [id]: val
        }, { merge: true });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
    }
  };

  const handleProjectChange = (id: string, val: string | boolean) => setProject(prev => ({ ...prev, [id]: val } as Project));
  const handleNewFilamentChange = (id: string, val: string) => setNewFilament(prev => ({ ...prev, [id]: val } as Filament));
  
  const handleTimeBlur = () => {
    const hours = parseSmartTime(project.horas_impressao);
    if (hours > 0) handleProjectChange('horas_impressao', hours.toFixed(2));
  };
  const handleWeightBlur = () => {
    const grams = parseSmartWeight(project.gramas_filamento);
    if (grams > 0) handleProjectChange('gramas_filamento', grams.toFixed(1));
  };

  const toggleHistoryVenda = async (id: number) => {
    if (!user) return;
    const item = history.find(p => p.id === id);
    if (!item) return;
    try {
      await updateDoc(doc(db, 'users', user.uid, 'projects', id.toString()), {
        venda_realizada: !item.venda_realizada
      });
      showToast("Status atualizado!");
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/projects/${id}`);
    }
  };

  const handleLoadAndPrint = (item: HistoryItem) => {
    setProject(item);
    setActiveTab('calc');
    setShowPrintModal(true);
  };

  // --- CÁLCULOS ESTOQUE ---
  const inventoryStats = useMemo(() => {
    let totalWeightGrams = 0;
    let totalValue = 0;
    let totalInitialGrams = 0;

    inventory.forEach(item => {
      const current = parseLocalFloat(item.currentWeight);
      const initial = parseLocalFloat(item.initialWeight);
      const cost = parseLocalFloat(item.cost);
      
      totalWeightGrams += current;
      totalInitialGrams += initial;
      
      if (initial > 0) {
        totalValue += (current / initial) * cost;
      }
    });

    return {
      totalWeightKg: (totalWeightGrams / 1000).toFixed(2),
      totalValue,
      fillPercentage: totalInitialGrams > 0 ? (totalWeightGrams / totalInitialGrams) * 100 : 0
    };
  }, [inventory]);

  const addFilamentToInventory = async () => {
    if (!user) return;
    if (!newFilament.type || !newFilament.colorName) {
      showToast("Preencha o tipo e o nome da cor do filamento.", "error"); 
      return;
    }
    const idStr = Date.now().toString();
    const item: Filament = { 
      ...newFilament, 
      id: idStr as any,
      ownerId: user.uid,
      purchaseDate: new Date().toISOString() 
    };
    try {
      await setDoc(doc(db, 'users', user.uid, 'filaments', idStr), item);
      setNewFilament(DEFAULT_FILAMENT);
      showToast("Filamento adicionado!");
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/filaments/${idStr}`);
    }
  };

  const removeFilament = (id: number) => {
    if (!user) return;
    setConfirmDialog({
      title: "Remover Filamento",
      message: "Tem certeza que deseja excluir este filamento do estoque?",
      action: async () => {
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'filaments', id.toString()));
          setConfirmDialog(null);
          showToast("Filamento removido.");
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/filaments/${id}`);
        }
      }
    });
  };

  const handleDeductWeight = async (id: number) => {
    if (!user) return;
    const amount = parseLocalFloat(deductAmounts[id]);
    const item = inventory.find(f => f.id === id);
    if (!item) return;

    if (amount > 0) {
      const newWeight = Math.max(0, parseLocalFloat(item.currentWeight) - amount);
      try {
        await updateDoc(doc(db, 'users', user.uid, 'filaments', id.toString()), {
          currentWeight: newWeight.toString()
        });
        setDeductAmounts(prev => ({ ...prev, [id]: '' }));
        showToast(`${amount}g deduzidos com sucesso.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/filaments/${id}`);
      }
    }
  };

  // --- CÁLCULOS CALCULADORA PRINCIPAIS ---
  const results = useMemo(() => {
    const S = {
      watts: parseLocalFloat(settings.consumo_watts),
      kwh: parseLocalFloat(settings.custo_kwh),
      printerPrice: parseLocalFloat(settings.valor_impressora),
      lifeHours: parseLocalFloat(settings.vida_util_horas),
      minProfit: parseLocalFloat(settings.lucro_minimo_projeto),
      manualLaborHour: parseLocalFloat(settings.valor_mao_obra)
    };
    const P = {
      qty: Math.max(1, parseInt(project.quantidade_pecas) || 1),
      grams: parseSmartWeight(project.gramas_filamento),
      hours: parseSmartTime(project.horas_impressao),
      finishMins: parseLocalFloat(project.tempo_acabamento),
      filPrice: parseLocalFloat(project.custo_filamento_kg) || parseLocalFloat(settings.custo_filamento_padrao),
      others: parseLocalFloat(project.custo_outros),
      pack: parseLocalFloat(project.custo_embalagem),
      margin: parseLocalFloat(project.margem_lucro_percentual),
      risk: parseLocalFloat(project.falha_risco_percentual)
    };

    const kwhPrice = (S.watts / 1000) * S.kwh;
    const depreciationPrice = S.lifeHours > 0 ? S.printerPrice / S.lifeHours : 0;
    
    const totalGrams = P.grams;
    const totalPrintHours = P.hours;
    const totalFinishHours = (P.finishMins / 60);

    const costFilament = (totalGrams / 1000) * P.filPrice;
    const costEnergy = kwhPrice * totalPrintHours;
    const costDepreciation = depreciationPrice * totalPrintHours;
    const costManualLabor = S.manualLaborHour * totalFinishHours;
    
    const productionSum = costFilament + costEnergy + costDepreciation + costManualLabor;
    const costFailMargin = productionSum * (P.risk / 100);
    const baseProductionCost = productionSum + costFailMargin;
    
    const costExtras = P.others + (P.pack * P.qty);
    
    const totalCost = baseProductionCost + costExtras;
    const unitTotalCost = totalCost / P.qty;
    
    const profitValue = baseProductionCost * (P.margin / 100);
    const finalPrice = baseProductionCost + profitValue + costExtras;
    
    const unitPrice = finalPrice / P.qty;
    const unitProfit = profitValue / P.qty;

    const priceML = unitPrice / (1 - 0.14);
    const priceShopee = unitPrice / (1 - 0.20);
    
    const breakdown = [
      { label: 'Filamento', value: costFilament / P.qty, color: 'bg-blue-500' },
      { label: 'Energia', value: costEnergy / P.qty, color: 'bg-amber-400' },
      { label: 'Máquina', value: costDepreciation / P.qty, color: 'bg-violet-500' },
      { label: 'Mão de Obra', value: costManualLabor / P.qty, color: 'bg-rose-400' },
      { label: `Risco (${P.risk}%)`, value: costFailMargin / P.qty, color: 'bg-red-500' },
      { label: 'Embalagem/Outros', value: costExtras / P.qty, color: 'bg-slate-400' }
    ].filter(item => item.value > 0);

    return {
      S, P,
      costs: { filament: costFilament, energy: costEnergy, depreciation: costDepreciation, manualLabor: costManualLabor, risk: costFailMargin, extras: costExtras },
      totalCost, unitTotalCost, actualProfit: profitValue, finalPrice, unitPrice, unitProfit,
      priceML, priceShopee, breakdown,
      isValid: P.grams > 0 && P.hours > 0,
    };
  }, [settings, project]);

  const roiData = useMemo(() => {
    const printerCost = parseLocalFloat(settings.valor_impressora);
    const soldItems = history.filter(i => i.venda_realizada);
    const unsoldItems = history.filter(i => !i.venda_realizada);
    
    const totalVendido = soldItems.reduce((acc, i) => acc + i.finalPrice, 0);
    const totalNaoVendido = unsoldItems.reduce((acc, i) => acc + i.finalPrice, 0);
    const totalLucroRealizado = soldItems.reduce((acc, i) => acc + (i.finalPrice - i.totalCost), 0);
    
    const faltaPagar = Math.max(0, printerCost - totalLucroRealizado);
    const percentPago = printerCost > 0 ? Math.min(100, (totalLucroRealizado / printerCost) * 100) : 100;

    return { totalVendido, totalNaoVendido, totalLucroRealizado, faltaPagar, percentPago, printerCost };
  }, [history, settings]);

  // --- AÇÕES GERAIS ---
  const saveToHistory = async () => {
    if (!user) return;
    if (!project.nome) { showToast("Dê um nome ao seu projeto para salvar.", "error"); return; }
    
    const idStr = Date.now().toString();
    const newEntry: HistoryItem = { 
      ...project, 
      id: idStr as any, 
      ownerId: user.uid,
      date: new Date().toISOString(), 
      finalPrice: results.finalPrice, 
      totalCost: results.totalCost 
    };
    try {
      await setDoc(doc(db, 'users', user.uid, 'projects', idStr), newEntry);
      showToast("Salvo com sucesso no banco de dados!");
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/projects/${idStr}`);
    }
  };

  const copyToClipboard = (text: string) => {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.style.position = "fixed";
    document.body.appendChild(textArea);
    textArea.select();
    try { 
      document.execCommand('copy'); 
      showToast("Copiado para a área de transferência!"); 
    } catch (err) { 
      showToast("Erro ao copiar.", "error"); 
    }
    document.body.removeChild(textArea);
  };

  const copyToSheets = () => {
    if (!results.isValid) return;
    const fmt = (num: number) => typeof num === 'number' ? num.toFixed(2).replace('.', ',') : num;
    const tsvContent = `PROJETO\t${project.nome || "Sem nome"}\nDATA\t${new Date().toLocaleDateString()}\n---\nItem\tUnitário\tTotal Lote\nFilamento\t${fmt(results.costs.filament/results.P.qty)}\t${fmt(results.costs.filament)}\nEnergia\t${fmt(results.costs.energy/results.P.qty)}\t${fmt(results.costs.energy)}\nDesgaste\t${fmt(results.costs.depreciation/results.P.qty)}\t${fmt(results.costs.depreciation)}\nMão de Obra\t${fmt(results.costs.manualLabor/results.P.qty)}\t${fmt(results.costs.manualLabor)}\nRisco\t${fmt(results.costs.risk/results.P.qty)}\t${fmt(results.costs.risk)}\nExtras\t${fmt(results.costs.extras/results.P.qty)}\t${fmt(results.costs.extras)}\nCUSTO TOTAL\t${fmt(results.unitTotalCost)}\t${fmt(results.totalCost)}\nLUCRO\t${fmt(results.unitProfit)}\t${fmt(results.actualProfit)}\nPREÇO FINAL\t${fmt(results.unitPrice)}\t${fmt(results.finalPrice)}`;
    copyToClipboard(tsvContent);
  };

  const exportToCSV = () => {
    if (!results.isValid) return;
    const safeName = project.nome ? project.nome.replace(/[^a-z0-9]/gi, '_') : 'orcamento';
    const BOM = "\uFEFF";
    const fmt = (num: number) => typeof num === 'number' ? num.toFixed(2).replace('.', ',') : num;
    const rows = [
      ["ITEM", "VALOR UNITARIO", "VALOR TOTAL (LOTE)"],
      ["Nome do Projeto", project.nome || "-", "-"],
      ["CUSTO TOTAL", fmt(results.unitTotalCost), fmt(results.totalCost)],
      ["Lucro", fmt(results.unitProfit), fmt(results.actualProfit)],
      ["PREÇO FINAL", fmt(results.unitPrice), fmt(results.finalPrice)]
    ];
    const csvContent = BOM + rows.map(e => e.join(";")).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${safeName}.csv`;
    link.click();
  };

  const confirmAndPrint = () => {
    setShowPrintModal(false);
    setTimeout(() => window.print(), 150);
  };

  const confirmReset = () => {
    setConfirmDialog({
      title: "Novo Orçamento",
      message: "Deseja limpar todos os dados atuais e começar do zero?",
      action: () => {
        setProject({ ...DEFAULT_PROJECT, custo_filamento_kg: settings.custo_filamento_padrao });
        setConfirmDialog(null);
      }
    });
  };

  return (
    <div className={`min-h-screen ${user ? 'bg-slate-50/80 pb-20' : 'bg-slate-900'} print:bg-white print:pb-0 font-sans text-slate-800 selection:bg-indigo-200`}>
      
      {/* ===== MODAIS E NOTIFICAÇÕES ===== */}
      <div className="print:hidden">
        <AnimatePresence>
          {notification && (
            <Toast message={notification.message} type={notification.type} onClose={() => setNotification(null)} />
          )}
        </AnimatePresence>
        
        <ConfirmModal 
          isOpen={!!confirmDialog} 
          title={confirmDialog?.title || ""} 
          message={confirmDialog?.message || ""} 
          onConfirm={confirmDialog?.action || (() => {})} 
          onCancel={() => setConfirmDialog(null)} 
        />
        
        <PrintModal 
          isOpen={showPrintModal} 
          clientName={project.nome_cliente} 
          onChange={(val) => handleProjectChange('nome_cliente', val)} 
          onConfirm={confirmAndPrint} 
          onCancel={() => setShowPrintModal(false)} 
        />
      </div>

      {/* ===== MAIN CONTROLLER SCREEN (AUTH vs LOADING vs APP) ===== */}
      {authLoading ? (
        <div className="min-h-screen w-full flex flex-col justify-center items-center bg-slate-50 relative print:hidden">
          <div className="animate-spin rounded-full h-12 w-12 border-t-4 border-indigo-600 border-r-4"></div>
          <p className="mt-4 text-slate-500 font-bold tracking-tight text-sm">Carregando dados seguros...</p>
        </div>
      ) : !user ? (
        // ======= AUTHENTICATION SCREEN =======
        <div className="min-h-screen flex flex-col justify-center items-center px-4 bg-gradient-to-br from-slate-900 via-indigo-950 to-indigo-900 relative overflow-hidden print:hidden py-10">
          <div className="absolute top-[-20%] right-[-10%] w-[32rem] h-[32rem] bg-indigo-500/15 rounded-full blur-[100px] pointer-events-none"></div>
          <div className="absolute bottom-[-10%] left-[-10%] w-[24rem] h-[24rem] bg-violet-500/15 rounded-full blur-[80px] pointer-events-none"></div>

          <div className="w-full max-w-sm z-10">
            <div className="text-center mb-10">
              <div className="bg-white/10 p-4 rounded-3xl backdrop-blur-md border border-white/10 inline-block mb-4 shadow-xl">
                <Box size={40} className="text-indigo-300 animate-pulse" />
              </div>
              <h1 className="text-4xl font-black text-white tracking-tighter">Domus.ND</h1>
              <p className="text-indigo-200/75 text-sm font-medium mt-1">Cálculos, Orçamentos e Controle de Peças 3D</p>
            </div>

            <div className="bg-white/90 backdrop-blur-xl p-8 rounded-[2.5rem] shadow-2xl border border-white flex flex-col">
              
              {/* Login / Register tabs */}
              <div className="bg-slate-100 p-1.5 rounded-2xl flex gap-1.5 mb-6">
                <button 
                  type="button" 
                  onClick={() => { setAuthMode('login'); setAuthError(null); }}
                  className={`flex-1 py-2.5 text-xs font-black rounded-xl transition-all ${
                    authMode === 'login' ? 'bg-white text-indigo-700 shadow-md' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Entrar
                </button>
                <button 
                  type="button" 
                  onClick={() => { setAuthMode('register'); setAuthError(null); }}
                  className={`flex-1 py-2.5 text-xs font-black rounded-xl transition-all ${
                    authMode === 'register' ? 'bg-white text-indigo-700 shadow-md' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Cadastrar
                </button>
              </div>

              {authError && (
                <div className="bg-red-50 border border-red-100 text-red-700 p-4 rounded-2xl mb-5 flex gap-2 text-xs font-bold leading-relaxed">
                  <AlertCircle size={16} className="shrink-0 text-red-500" />
                  <span>{authError}</span>
                </div>
              )}

              <form onSubmit={handleEmailAuthSubmit} className="space-y-4">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider ml-1">E-mail</label>
                  <div className="relative">
                    <Mail size={16} className="absolute left-4 top-3.5 text-slate-400 pointer-events-none" />
                    <input 
                      type="email" 
                      required 
                      placeholder="seu@email.com" 
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold text-slate-700 focus:outline-none focus:border-indigo-500 focus:bg-white transition-all shadow-inner"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider ml-1">Senha</label>
                  <div className="relative">
                    <Key size={16} className="absolute left-4 top-3.5 text-slate-400 pointer-events-none" />
                    <input 
                      type="password" 
                      required 
                      placeholder="••••••••" 
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold text-slate-700 focus:outline-none focus:border-indigo-500 focus:bg-white transition-all shadow-inner"
                    />
                  </div>
                </div>

                <button 
                  type="submit" 
                  disabled={submittingAuth}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-black py-4 rounded-2xl transition-all shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 mt-2 disabled:opacity-50 text-sm cursor-pointer"
                >
                  {submittingAuth ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                  ) : authMode === 'login' ? 'Acessar Painel 3D' : 'Criar minha Conta'}
                </button>
              </form>

              {/* Federated Login Separator */}
              <div className="relative flex py-5 items-center">
                <div className="flex-grow border-t border-slate-200"></div>
                <span className="flex-shrink mx-4 text-slate-400 text-[10px] uppercase font-black tracking-widest">Ou acessar com</span>
                <div className="flex-grow border-t border-slate-200"></div>
              </div>

              {/* Google Button */}
              <button 
                type="button"
                onClick={handleGoogleLogin} 
                disabled={submittingAuth}
                className="w-full bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold py-3.5 rounded-2xl transition-all flex items-center justify-center gap-3 text-sm cursor-pointer disabled:opacity-50"
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v3.92h6.61a5.66 5.66 0 0 1-2.45 3.71v3.08h3.95c2.31-2.13 3.63-5.27 3.63-8.64z"/>
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.95-3.08c-1.1.74-2.52 1.18-3.98 1.18-3.07 0-5.67-2.08-6.6-4.88H1.36v3.18C3.33 21.28 7.39 24 12 24z"/>
                  <path fill="#FBBC05" d="M5.4 14.31A7.16 7.16 0 0 1 5 12c0-.8.14-1.58.4-2.31V6.51H1.36A11.94 11.94 0 0 0 0 12c0 1.98.48 3.86 1.36 5.49l4.04-3.18z"/>
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0 7.39 0 3.33 2.72 1.36 6.51l4.04 3.18c.93-2.8 3.53-4.94 6.6-4.94z"/>
                </svg>
                Google Sign-In
              </button>

              <div className="bg-indigo-50/50 rounded-2xl p-4 border border-indigo-100/50 mt-6 text-[11px] text-indigo-700/90 font-bold leading-relaxed flex gap-2.5">
                <Sparkles size={20} className="shrink-0 text-indigo-500 animate-pulse" />
                <p>
                  Nota: Certifique-se de habilitar o login com dados normais (E-mail/Senha) e Google provider no painel do console do seu projeto Firebase.
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        // ======= MAIN INTERACTIVE PANEL (AUTHENTICATED) =======
        <div>
          <div className="print:hidden">
            <header className="bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-950 text-white pt-10 pb-16 px-6 rounded-b-[3rem] shadow-2xl relative overflow-hidden">
              <div className="absolute top-[-50%] right-[-20%] w-96 h-96 bg-indigo-500/20 rounded-full blur-[80px]"></div>
              <div className="absolute bottom-[-20%] left-[-10%] w-72 h-72 bg-violet-500/20 rounded-full blur-[60px]"></div>
              
              <div className="relative z-10 max-w-lg mx-auto flex justify-between items-center">
                <div>
                  <h1 className="text-4xl font-black tracking-tighter flex items-center gap-3">
                    <div className="bg-white/10 p-2.5 rounded-2xl backdrop-blur-md border border-white/10">
                      <Box size={28} className="text-indigo-300" />
                    </div>
                    Domus.ND
                  </h1>
                  <p className="text-indigo-200/80 text-sm font-medium mt-2 ml-1 tracking-wide">Gestão & Orçamentos 3D</p>
                </div>

                <div className="flex flex-col items-end">
                  <div className="flex items-center gap-2 text-indigo-200 text-xs font-black bg-white/5 border border-white/10 pl-3.5 pr-2.5 py-1.5 rounded-full select-none cursor-default truncate max-w-[160px]">
                    <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full shrink-0"></div>
                    <span className="truncate">{user.email}</span>
                    <button 
                      type="button"
                      onClick={handleSignOut}
                      className="p-1 rounded-full text-indigo-200 hover:text-white hover:bg-white/10 shrink-0 transition-all cursor-pointer"
                      title="Sair"
                    >
                      <LogOut size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </header>

            {/* NAVEGAÇÃO DE ABAS (Flutuante) */}
            <div className="max-w-lg mx-auto px-4 -mt-7 relative z-20 mb-10">
              <div className="bg-white/90 backdrop-blur-xl p-2 rounded-3xl shadow-xl shadow-indigo-900/10 border border-white/50 flex gap-2 overflow-x-auto scrollbar-hide">
                {[
                  { id: 'calc', icon: Calculator, label: 'Cálculo' }, 
                  { id: 'inventory', icon: Database, label: 'Estoque' },
                  { id: 'history', icon: HistoryIcon, label: 'Histórico' }, 
                  { id: 'settings', icon: SettingsIcon, label: 'Ajustes' }
                ].map(tab => (
                  <button 
                    key={tab.id} 
                    onClick={() => setActiveTab(tab.id)} 
                    className={`flex-1 px-4 py-3 rounded-2xl text-[13px] font-bold flex flex-col items-center gap-1.5 transition-all duration-300 ${
                      activeTab === tab.id ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 scale-105' : 'bg-transparent text-slate-500 hover:bg-slate-50 hover:text-indigo-600'
                    }`}
                  >
                    <tab.icon size={20} className={activeTab === tab.id ? "text-indigo-100" : "opacity-70"} /> 
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <main className="px-4 max-w-lg mx-auto">
              
              <AnimatePresence mode="wait">
                {/* ==========================================
                    ABA 1: CALCULADORA
                    ========================================== */}
                {activeTab === 'calc' && (
                  <motion.div 
                    key="calc-tab"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -15 }}
                    transition={{ duration: 0.25 }}
                    className="flex flex-col gap-8"
                  >
                    {roiData.printerCost > 0 && (
                      <div className="flex items-center justify-between bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-100/60 p-6 rounded-[2rem] shadow-lg shadow-emerald-100/50">
                        <div>
                          <p className="text-[11px] font-black text-emerald-600/80 uppercase tracking-widest mb-1.5 flex items-center gap-1.5"><TrendingUp size={14}/> Máquina Paga</p>
                          <p className="text-sm font-semibold text-emerald-900">
                            Falta: <span className="font-black text-emerald-600 text-base">{formatCurrency(roiData.faltaPagar)}</span>
                          </p>
                        </div>
                        <div className="text-right">
                          <div className="text-3xl font-black text-emerald-500 tracking-tighter">{roiData.percentPago.toFixed(1)}%</div>
                        </div>
                      </div>
                    )}

                    <Card>
                      <div className="flex justify-between items-center mb-6">
                        <SectionHeader title="Projeto & Medidas" icon={Package} description="Valores totais do lote fatiado" />
                        <button onClick={confirmReset} className="text-indigo-400 hover:text-indigo-600 hover:bg-indigo-50 p-2.5 rounded-full transition-all active:scale-95" title="Novo Orçamento">
                          <PlusCircle size={22}/>
                        </button>
                      </div>
                      
                      <div className="space-y-5">
                        <InputField id="nome" label="Nome do Projeto / Peça" value={project.nome} onChange={handleProjectChange} placeholder="Ex: Suportes de Monitor" />
                        
                        <div className="grid grid-cols-2 gap-5">
                          <InputField id="gramas_filamento" label="Peso Total" value={project.gramas_filamento} onChange={handleProjectChange} onBlur={handleWeightBlur} suffix="g" placeholder="500" />
                          <InputField id="horas_impressao" label="Tempo Impr." value={project.horas_impressao} onChange={handleProjectChange} onBlur={handleTimeBlur} suffix="h" placeholder="12.5" />
                          <InputField id="tempo_acabamento" label="Acabamento" value={project.tempo_acabamento} onChange={handleProjectChange} suffix="min" placeholder="60" />
                          <InputField id="quantidade_pecas" label="Qtd. Peças" value={project.quantidade_pecas} onChange={handleProjectChange} suffix="un" />
                        </div>
                      </div>
                    </Card>

                    <Card>
                      <SectionHeader title="Custos e Materiais" icon={DollarSign} />
                      <div className="mb-6">
                        <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider ml-2 mb-3 block">Material Base (Predefinições)</label>
                        <div className="flex gap-2.5 mb-4 overflow-x-auto pb-2 scrollbar-hide">
                          {MATERIAL_PRESETS.map(m => (
                            <button 
                              key={m.label} 
                              type="button"
                              onClick={() => handleProjectChange('custo_filamento_kg', m.cost)}
                              className={`px-5 py-3 text-xs font-bold rounded-2xl border-2 transition-all whitespace-nowrap ${
                                project.custo_filamento_kg === m.cost 
                                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/20 scale-105' 
                                  : 'bg-white text-slate-600 border-slate-100 hover:border-indigo-200 hover:bg-indigo-50/50'
                              }`}
                            >
                              {m.label} <span className="opacity-70 font-medium ml-1">R$ {m.cost}</span>
                            </button>
                          ))}
                        </div>
                        <InputField id="custo_filamento_kg" label="Valor do Kg Atual" value={project.custo_filamento_kg} onChange={handleProjectChange} suffix="R$" />
                      </div>

                      <div className="grid grid-cols-2 gap-5 border-t border-slate-100 pt-6">
                        <InputField id="custo_embalagem" label="Embalagem (Unit.)" value={project.custo_embalagem} onChange={handleProjectChange} suffix="R$" placeholder="0,00" />
                        <InputField id="custo_outros" label="Outros (Lote)" value={project.custo_outros} onChange={handleProjectChange} suffix="R$" placeholder="0,00" />
                      </div>
                    </Card>

                    <Card>
                      <SectionHeader title="Margens Estratégicas" icon={Percent} />
                      <div className="grid grid-cols-2 gap-5">
                        <InputField id="falha_risco_percentual" label="Risco (Falhas)" value={project.falha_risco_percentual} onChange={handleProjectChange} suffix="%" />
                        <InputField id="margem_lucro_percentual" label="Margem Lucro" value={project.margem_lucro_percentual} onChange={handleProjectChange} suffix="%" />
                      </div>
                    </Card>

                    {results.isValid ? (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.98 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="flex flex-col gap-8"
                      >
                        {/* HERÓI PRINCIPAL */}
                        <div className="bg-gradient-to-br from-indigo-600 via-violet-700 to-indigo-900 rounded-[2.5rem] p-8 text-white shadow-2xl shadow-indigo-900/30 relative overflow-hidden">
                          <div className="absolute top-[-10%] right-[-5%] p-4 opacity-10 rotate-12"><DollarSign size={150} /></div>
                          
                          <div className="text-center relative z-10 mb-8 mt-2">
                            <p className="text-indigo-200 font-bold text-[11px] uppercase tracking-[0.2em] mb-2">
                              Preço de Venda {results.P.qty > 1 ? '(Unitário)' : ''}
                            </p>
                            <h2 className="text-6xl font-black tracking-tighter drop-shadow-md">{formatCurrency(results.unitPrice)}</h2>
                            
                            {results.P.qty > 1 && (
                              <div className="mt-6 inline-flex items-center gap-2.5 bg-white/10 px-5 py-2.5 rounded-full border border-white/20 backdrop-blur-md shadow-inner">
                                <Package size={16} className="text-indigo-200"/>
                                <span className="text-xs font-bold text-indigo-100 uppercase tracking-wider">Lote ({results.P.qty}x):</span>
                                <span className="text-sm font-black">{formatCurrency(results.finalPrice)}</span>
                              </div>
                            )}
                          </div>
                          
                          <div className="grid grid-cols-2 gap-4 bg-white/10 p-5 rounded-[1.5rem] border border-white/20 relative z-10 backdrop-blur-sm">
                            <div>
                              <p className="text-[10px] uppercase tracking-widest font-bold text-indigo-200/80 mb-1">Custo Un.</p>
                              <p className="font-bold text-lg">{formatCurrency(results.unitTotalCost)}</p>
                            </div>
                            <div className="text-right border-l border-white/20 pl-4">
                              <p className="text-[10px] uppercase tracking-widest font-bold text-emerald-300/80 mb-1">Lucro Un.</p>
                              <p className="font-black text-lg text-emerald-400">{formatCurrency(results.unitProfit)}</p>
                            </div>
                          </div>
                        </div>

                        {/* MARKETPLACES */}
                        <div>
                          <h3 className="text-[11px] font-black text-slate-400 mb-4 uppercase tracking-widest ml-2">Venda em Plataformas</h3>
                          <div className="grid grid-cols-2 gap-4">
                            <div className="bg-gradient-to-br from-amber-50 to-yellow-50 border border-amber-200/60 rounded-[1.5rem] p-5 flex flex-col items-center justify-center text-center shadow-sm">
                              <span className="text-[10px] font-black text-amber-700/70 uppercase tracking-widest mb-1.5">Mercado Livre (14%)</span>
                              <span className="text-2xl font-black text-amber-600">{formatCurrency(results.priceML)}</span>
                            </div>
                            <div className="bg-gradient-to-br from-orange-50 to-red-50 border border-orange-200/60 rounded-[1.5rem] p-5 flex flex-col items-center justify-center text-center shadow-sm">
                              <span className="text-[10px] font-black text-orange-700/70 uppercase tracking-widest mb-1.5">Shopee (20%)</span>
                              <span className="text-2xl font-black text-orange-600">{formatCurrency(results.priceShopee)}</span>
                            </div>
                          </div>
                        </div>

                        {/* RAIO-X */}
                        <Card>
                          <SectionHeader title="Raio-X do Custo Unitário" icon={PieChart} />
                          <div className="space-y-5 mt-6">
                            {results.breakdown.map((item, idx) => {
                              const percent = (item.value / results.unitTotalCost) * 100;
                              return (
                                <div key={idx} className="group">
                                  <div className="flex justify-between text-xs font-bold text-slate-600 mb-2">
                                    <span>{item.label}</span>
                                    <span className="text-slate-800">{formatCurrency(item.value)} <span className="opacity-50 ml-1 font-medium">({percent.toFixed(0)}%)</span></span>
                                  </div>
                                  <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden shadow-inner font-sans">
                                    <div className={`h-full ${item.color} rounded-full transition-all duration-1000 ease-out`} style={{ width: `${percent}%` }}></div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </Card>

                        {/* AÇÕES */}
                        <div className="bg-white/80 backdrop-blur-xl p-6 rounded-[2rem] border border-white shadow-xl shadow-slate-200/50 flex flex-col gap-4">
                          <button 
                            type="button"
                            onClick={() => handleProjectChange('venda_realizada', !project.venda_realizada)}
                            className={`flex items-center justify-center gap-3 p-4 rounded-2xl font-black border-2 transition-all duration-300 ${
                              project.venda_realizada 
                                ? 'bg-indigo-50 border-indigo-600 text-indigo-700 shadow-md shadow-indigo-100' 
                                : 'bg-white border-slate-200 text-slate-400 hover:border-slate-300 hover:text-slate-600'
                            }`}
                          >
                            {project.venda_realizada ? <CheckSquare size={22}/> : <Square size={22}/>}
                            {project.venda_realizada ? 'VENDA FECHADA!' : 'MARCAR COMO FECHADO'}
                          </button>
                          
                          <button onClick={() => setShowPrintModal(true)} className="w-full bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white flex items-center justify-center gap-2.5 p-4 rounded-2xl font-black transition-all shadow-xl shadow-emerald-500/20 active:scale-[0.98]">
                            <Printer size={22} /> GERAR ORÇAMENTO (PDF)
                          </button>

                          <div className="grid grid-cols-3 gap-3 mt-2">
                            <button onClick={saveToHistory} className="flex flex-col items-center justify-center gap-2 bg-slate-50 p-4 rounded-2xl border border-slate-100 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-600 text-slate-500 font-bold text-[11px] uppercase tracking-wider transition-all">
                              <Save size={20}/> Salvar
                            </button>
                            <button onClick={copyToSheets} className="flex flex-col items-center justify-center gap-2 bg-slate-50 p-4 rounded-2xl border border-slate-100 hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-600 text-slate-500 font-bold text-[11px] uppercase tracking-wider transition-all">
                              <Copy size={20}/> Copiar
                            </button>
                            <button onClick={exportToCSV} className="flex flex-col items-center justify-center gap-2 bg-slate-50 p-4 rounded-2xl border border-slate-100 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-600 text-slate-500 font-bold text-[11px] uppercase tracking-wider transition-all">
                              <Download size={20}/> Excel
                            </button>
                          </div>
                        </div>

                      </motion.div>
                    ) : (
                      <div className="text-center p-12 bg-white/50 backdrop-blur-sm border-2 border-dashed border-slate-200 rounded-[2.5rem] mt-4">
                        <Package size={48} className="mx-auto text-slate-300 mb-4" />
                        <p className="text-slate-500 font-bold">Preencha o peso e tempo<br/>para visualizar os custos.</p>
                      </div>
                    )}
                  </motion.div>
                )}

                {/* ==========================================
                    ABA 2: ESTOQUE 
                    ========================================== */}
                {activeTab === 'inventory' && (
                  <motion.div 
                    key="inventory-tab"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -15 }}
                    transition={{ duration: 0.25 }}
                    className="flex flex-col gap-8"
                  >
                    {/* Dashboard Estoque */}
                    <div className="bg-gradient-to-br from-indigo-900 to-violet-900 rounded-[2rem] p-6 text-white shadow-xl shadow-indigo-900/20 flex items-center justify-between">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-indigo-200/80 mb-1">Total em Estoque</p>
                        <p className="text-3xl font-black">{inventoryStats.totalWeightKg} <span className="text-lg font-bold opacity-70">kg</span></p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-300/80 mb-1">Valor Imobilizado</p>
                        <p className="text-2xl font-black text-emerald-400">{formatCurrency(inventoryStats.totalValue)}</p>
                      </div>
                    </div>

                    {/* Adicionar Filamento */}
                    <Card>
                      <SectionHeader title="Adicionar Filamento" icon={Plus} />
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <InputField id="type" label="Tipo" value={newFilament.type} onChange={handleNewFilamentChange} placeholder="Ex: PLA, PETG" />
                        <InputField id="colorName" label="Cor" value={newFilament.colorName} onChange={handleNewFilamentChange} placeholder="Ex: Preto" />
                        
                        <div className="flex flex-col gap-1.5 w-full">
                          <label className="text-[11px] font-black text-slate-400 uppercase tracking-wider ml-2">Cor (Hex)</label>
                          <div className="flex items-center gap-3 pl-4 pr-2 py-2.5 bg-slate-50/50 border-2 border-slate-100 rounded-2xl">
                            <input type="color" value={newFilament.colorHex} onChange={(e) => handleNewFilamentChange('colorHex', e.target.value)} className="w-8 h-8 rounded cursor-pointer border-0 p-0 bg-transparent" />
                            <input type="text" value={newFilament.colorHex} onChange={(e) => handleNewFilamentChange('colorHex', e.target.value)} className="w-full bg-transparent focus:outline-none font-bold text-slate-700 uppercase text-xs" />
                          </div>
                        </div>
                        <InputField id="cost" label="Preço (Custo)" value={newFilament.cost} onChange={handleNewFilamentChange} suffix="R$" />
                        <InputField id="initialWeight" label="Peso Inicial (g)" value={newFilament.initialWeight} onChange={handleNewFilamentChange} suffix="g" />
                        <InputField id="currentWeight" label="Peso Atual (g)" value={newFilament.currentWeight} onChange={handleNewFilamentChange} suffix="g" />
                      </div>
                      <button onClick={addFilamentToInventory} className="w-full py-4 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-black rounded-2xl transition-colors flex justify-center items-center gap-2 border border-indigo-200/50">
                        <Database size={18} /> Cadastrar Filamento
                      </button>
                    </Card>

                    {/* Lista de Estoque */}
                    <div className="flex flex-col gap-5">
                      <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-2">Meus Filamentos</h3>
                      
                      {inventory.length === 0 ? (
                        <div className="text-center p-10 border-2 border-dashed border-slate-200 rounded-[2rem] text-slate-400 font-bold">Nenhum filamento cadastrado.</div>
                      ) : (
                        inventory.map(item => {
                          const current = parseLocalFloat(item.currentWeight);
                          const initial = parseLocalFloat(item.initialWeight);
                          const percent = initial > 0 ? Math.min(100, Math.max(0, (current / initial) * 100)) : 0;
                          
                          return (
                            <div key={item.id} className="bg-white/80 backdrop-blur-xl rounded-[1.5rem] border border-white shadow-lg shadow-slate-200/30 p-5 relative overflow-hidden group">
                              <div className="absolute top-0 right-0 p-3 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button onClick={() => removeFilament(item.id)} className="text-slate-300 hover:text-red-500 bg-white rounded-full p-2 shadow-sm"><Trash2 size={16}/></button>
                              </div>
                              
                              <div className="flex gap-4 items-center mb-5">
                                <div className="w-12 h-12 rounded-full border-4 border-slate-50 shadow-inner flex-shrink-0" style={{ backgroundColor: item.colorHex || '#ccc' }}></div>
                                <div>
                                  <h4 className="font-black text-slate-800 text-lg flex items-center gap-2">{item.type} <span className="text-sm font-bold text-slate-400">• {item.colorName}</span></h4>
                                  <p className="text-xs font-bold text-emerald-600">Custo: {formatCurrency(parseLocalFloat(item.cost))}</p>
                                </div>
                              </div>

                              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 mb-4">
                                <div className="flex justify-between items-end mb-2">
                                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Restante</span>
                                  <span className="font-black text-slate-700">{current}g <span className="text-xs text-slate-400">/ {initial}g</span></span>
                                </div>
                                <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                                  <div className={`h-full rounded-full transition-all ${percent > 50 ? 'bg-emerald-400' : percent > 20 ? 'bg-amber-400' : 'bg-red-500'}`} style={{ width: `${percent}%` }}></div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <input 
                                  type="number" 
                                  placeholder="Qtd usada (g)" 
                                  value={deductAmounts[item.id] || ''} 
                                  onChange={(e) => setDeductAmounts(prev => ({...prev, [item.id]: e.target.value}))}
                                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 focus:outline-none focus:border-indigo-400"
                                />
                                <button onClick={() => handleDeductWeight(item.id)} className="bg-slate-800 hover:bg-slate-700 text-white p-3 rounded-xl transition-colors shadow-md flex-shrink-0">
                                  <MinusCircle size={18}/>
                                </button>
                              </div>

                            </div>
                          )
                        })
                      )}
                    </div>
                  </motion.div>
                )}

                {/* ==========================================
                    ABA 3: HISTÓRICO
                    ========================================== */}
                {activeTab === 'history' && (
                  <motion.div 
                    key="history-tab"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -15 }}
                    transition={{ duration: 0.25 }}
                    className="flex flex-col gap-6"
                  >
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-gradient-to-br from-indigo-600 to-indigo-800 text-white p-6 rounded-[2rem] shadow-xl shadow-indigo-600/20">
                        <p className="text-[10px] font-bold uppercase tracking-widest mb-2 opacity-80 flex items-center gap-1.5"><CheckCircle2 size={14}/> Vendido</p>
                        <p className="text-2xl font-black">{formatCurrency(roiData.totalVendido)}</p>
                      </div>
                      <div className="bg-white border-2 border-slate-100 text-slate-600 p-6 rounded-[2rem] shadow-sm">
                        <p className="text-[10px] font-bold uppercase tracking-widest mb-2 flex items-center gap-1.5"><Clock size={14}/> Aguardando</p>
                        <p className="text-2xl font-black">{formatCurrency(roiData.totalNaoVendido)}</p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-5 mt-2">
                      {history.length === 0 ? (
                        <div className="text-center p-10 border-2 border-dashed border-slate-200 rounded-[2rem] text-slate-400 font-bold">Nenhum histórico disponível.</div>
                      ) : (
                        history.map(item => (
                          <div key={item.id} className="bg-white/80 backdrop-blur-xl rounded-[2rem] border border-white shadow-xl shadow-slate-200/40 overflow-hidden flex flex-col group">
                            <div className="p-6 relative flex-1">
                              <h3 className="font-black text-slate-800 text-lg pr-10 tracking-tight">{item.nome}</h3>
                              <p className="text-xs font-bold text-slate-400 mt-1">
                                {new Date(item.date).toLocaleDateString('pt-BR')} • {item.quantidade_pecas} {parseInt(item.quantidade_pecas) > 1 ? 'peças' : 'peça'}
                              </p>
                              
                              <button 
                                onClick={() => setConfirmDialog({ 
                                  title: "Excluir Orçamento", 
                                  message: "Deseja apagar este item?", 
                                  action: async () => { 
                                    try {
                                      await deleteDoc(doc(db, 'users', user.uid, 'projects', item.id.toString()));
                                      setConfirmDialog(null);
                                      showToast("Orçamento excluído.");
                                    } catch (err) {
                                      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/projects/${item.id}`);
                                    }
                                  }
                                })} 
                                className="absolute top-6 right-6 text-slate-300 hover:text-red-500 transition-colors bg-slate-50 hover:bg-red-50 p-2 rounded-full"
                              >
                                <Trash2 size={16}/>
                              </button>

                              <div className="flex justify-between items-end mt-6 pt-5 border-t border-slate-100">
                                <div>
                                  <span className="block text-[10px] text-slate-400 uppercase font-black tracking-wider mb-1">Custo Lote</span>
                                  <span className="font-bold text-slate-600">{formatCurrency(item.totalCost)}</span>
                                </div>
                                <div className="text-right">
                                  <span className="block text-[10px] text-indigo-400 uppercase font-black tracking-wider mb-1">Venda Lote</span>
                                  <span className="font-black text-indigo-600 text-xl">{formatCurrency(item.finalPrice)}</span>
                                </div>
                              </div>
                            </div>
                            
                            <div className="flex border-t border-slate-100 bg-slate-50/50">
                              <button onClick={() => handleLoadAndPrint(item)} className="flex-1 py-4 text-xs font-black text-indigo-600 hover:bg-indigo-100/50 transition-colors flex justify-center items-center gap-2 border-r border-slate-100">
                                <Printer size={16}/> Imprimir
                              </button>
                              <button onClick={() => toggleHistoryVenda(item.id)} className={`flex-1 py-4 text-xs font-black transition-colors flex justify-center items-center gap-2 ${item.venda_realizada ? 'bg-emerald-100/50 text-emerald-700' : 'text-slate-500 hover:bg-slate-100'}`}>
                                {item.venda_realizada ? <><CheckCircle2 size={16}/> Vendido</> : 'Marcar Vendido'}
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}

                {/* ==========================================
                    ABA 4: AJUSTES
                    ========================================== */}
                {activeTab === 'settings' && (
                  <motion.div 
                    key="settings-tab"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -15 }}
                    transition={{ duration: 0.25 }}
                    className="flex flex-col gap-8"
                  >
                    <Card>
                      <SectionHeader title="Energia e Máquina" icon={Zap} />
                      <div className="space-y-4">
                        <InputField id="consumo_watts" label="Consumo Impressora" value={settings.consumo_watts} onChange={handleSettingChange} suffix="W" />
                        <InputField id="custo_kwh" label="Custo Energia" value={settings.custo_kwh} onChange={handleSettingChange} suffix="R$/kWh" />
                        <InputField id="valor_impressora" label="Valor da Máquina" value={settings.valor_impressora} onChange={handleSettingChange} suffix="R$" />
                        <InputField id="vida_util_horas" label="Vida Útil Est." value={settings.vida_util_horas} onChange={handleSettingChange} suffix="h" />
                      </div>
                    </Card>
                    
                    <Card>
                      <SectionHeader title="Custos Base" icon={TrendingUp} />
                      <div className="space-y-4">
                        <InputField id="custo_filamento_padrao" label="Custo Padrão Filamento (Kg)" value={settings.custo_filamento_padrao} onChange={handleSettingChange} suffix="R$" />
                        <InputField id="lucro_minimo_projeto" label="Lucro Mínimo por Trabalho" value={settings.lucro_minimo_projeto} onChange={handleSettingChange} suffix="R$" />
                        <InputField id="valor_mao_obra" label="Valor Mão de Obra (Hora)" value={settings.valor_mao_obra} onChange={handleSettingChange} suffix="R$/h" />
                      </div>
                    </Card>
                  </motion.div>
                )}
              </AnimatePresence>

            </main>
          </div>

          {/* ===== LAYOUT DO PDF (Exclusivo para Impressão) ===== */}
          <div className="hidden print:block max-w-4xl mx-auto p-12 text-slate-800 bg-white min-h-screen">
            <div className="border-b-4 border-indigo-600 pb-8 mb-10 flex justify-between items-end">
              <div>
                <h1 className="text-4xl font-black text-indigo-700 leading-none mb-2 tracking-tighter">Domus.ND</h1>
                <p className="text-slate-500 text-sm font-bold tracking-wide uppercase">Soluções em Prototipagem e Manufatura Aditiva</p>
              </div>
              <div className="text-right">
                <h2 className="text-3xl font-black uppercase tracking-widest text-slate-800 mb-2">Orçamento</h2>
                <p className="text-slate-500 text-sm font-bold">Data: {new Date().toLocaleDateString('pt-BR')}</p>
              </div>
            </div>

            <div className="bg-slate-50 border-2 border-slate-200 rounded-3xl p-8 mb-10">
              <div className="grid grid-cols-2 gap-8">
                <div>
                  <p className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Cliente / Empresa</p>
                  <p className="text-xl font-black text-slate-800">{project.nome_cliente || 'Ao cliente parceiro'}</p>
                </div>
                <div>
                  <p className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Projeto / Peça</p>
                  <p className="text-xl font-black text-slate-800">{project.nome || 'Desenvolvimento 3D'}</p>
                </div>
              </div>
            </div>

            <div className="mb-12">
              <h3 className="text-sm font-black uppercase tracking-widest text-indigo-600 mb-4 flex items-center gap-2">
                <span className="inline-block w-2.5 h-2.5 bg-indigo-600 rounded-full"></span> Especificações de Produção
              </h3>
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-slate-800 text-white text-xs uppercase tracking-widest text-left">
                    <th className="p-4 rounded-tl-2xl">Item</th>
                    <th className="p-4 text-center">Peso Unit.</th>
                    <th className="p-4 text-center">Tempo Est. Unit.</th>
                    <th className="p-4 text-center rounded-tr-2xl">Qtd.</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b-2 border-slate-100 bg-white">
                    <td className="p-4 font-bold text-sm text-slate-700">Impressão 3D Customizada</td>
                    <td className="p-4 text-center text-sm font-bold text-slate-500">{(parseSmartWeight(project.gramas_filamento) / Math.max(1, parseInt(project.quantidade_pecas) || 1)).toFixed(1)}g</td>
                    <td className="p-4 text-center text-sm font-bold text-slate-500">
                      {(parseSmartTime(project.horas_impressao) / Math.max(1, parseInt(project.quantidade_pecas) || 1)).toFixed(1)}h {parseLocalFloat(project.tempo_acabamento) > 0 ? ` (+ ${(parseLocalFloat(project.tempo_acabamento) / Math.max(1, parseInt(project.quantidade_pecas) || 1)).toFixed(0)}m acab.)` : ''}
                    </td>
                    <td className="p-4 text-center font-black text-lg text-slate-800">{Math.max(1, parseInt(project.quantidade_pecas) || 1)} un</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex bg-indigo-50 border-2 border-indigo-100 rounded-3xl overflow-hidden mb-10">
              <div className="w-1/2 p-10 flex flex-col justify-center border-r-2 border-indigo-100">
                <p className="text-sm italic text-slate-700 leading-relaxed font-semibold">
                  "Garantimos rigor dimensional, acabamento industrial e inspeção de qualidade peça por peça para assegurar a perfeita aplicação do seu projeto."
                </p>
              </div>
              <div className="w-1/2 p-10 text-right bg-white flex flex-col justify-center">
                {parseInt(project.quantidade_pecas) > 1 ? (
                  <>
                    <p className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Investimento (Lote Total)</p>
                    <p className="text-5xl font-black text-indigo-600 leading-none m-0 mb-4 tracking-tighter">{formatCurrency(results.finalPrice)}</p>
                    <p className="text-sm font-bold text-slate-400 pt-4 border-t-2 border-slate-100 inline-block ml-auto">
                      Por unidade: <span className="text-slate-800">{formatCurrency(results.unitPrice)}</span>
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Investimento Total</p>
                    <p className="text-5xl font-black text-indigo-600 leading-none m-0 tracking-tighter">{formatCurrency(results.finalPrice)}</p>
                  </>
                )}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-4">Condições Comerciais</h3>
              <ul className="text-sm text-slate-600 font-medium space-y-3 list-disc pl-5">
                <li><strong>Pagamento:</strong> 50% no pedido e 50% na entrega (Pix, Boleto ou Cartão).</li>
                <li><strong>Prazos:</strong> Início da produção logo após a aprovação formal do orçamento.</li>
                <li><strong>Validade:</strong> Esta proposta é válida por 10 dias úteis.</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
