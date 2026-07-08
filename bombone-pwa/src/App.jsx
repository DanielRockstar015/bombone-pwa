import { useState, useEffect, useCallback, useRef } from "react";

/* ─── Helpers de fecha ───────────────────────────────────────────────────── */
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};
const fmtDate = (d) => {
  const [y, mo, day] = d.split("-").map(Number);
  return new Date(y, mo-1, day).toLocaleDateString("es-ES", { day:"2-digit", month:"short", year:"numeric" });
};
const fmt = (n) =>
  new Intl.NumberFormat("es-CO", { style:"currency", currency:"COP", maximumFractionDigits:0 }).format(n);

/* ─── Estados ────────────────────────────────────────────────────────────── */
const STATUS_COLOR = { pendiente:"#f9a8d4", realizado:"#a78bfa", entregado:"#6ee7b7", cancelado:"#fca5a5" };
const STATUS_EMOJI = { pendiente:"⏳", realizado:"✅", entregado:"🎁", cancelado:"❌" };
const STATUS_LABEL = { pendiente:"Pendiente", realizado:"Realizado", entregado:"Entregado", cancelado:"Cancelado" };

/* ─── WhatsApp ───────────────────────────────────────────────────────────── */
const openWhatsApp = (phone, message) => {
  const number = phone.replace(/\D/g,"");
  window.open(`https://wa.me/${number}?text=${encodeURIComponent(message)}`, "_blank");
};
const buildWaMsg = (order) => {
  const total    = order.items.reduce((s,i) => s+i.price*i.qty, 0);
  const productos = order.items.map(i => `${i.icon} ${i.name} x${i.qty}`).join(", ");
  return `¡Hola ${order.client}!  Tu pedido de Bomboné ya está listo para recoger.\n\n ${productos}\n Total: ${fmt(total)}${order.note?`\n ${order.note}`:""}\n\n¡Te esperamos con amor! `;
};

/* ─── Productos por defecto ──────────────────────────────────────────────── */
const DEFAULT_PRODUCTS = [
  { id:"e1", group:"❤️ Especiales",      name:"Corazón de Chocolate", icon:"❤️", price:50000 },
  { id:"e2", group:"❤️ Especiales",      name:"Oso de Chocolate",     icon:"🐻", price:50000 },
  { id:"g1", group:"🍪 Galletas",        name:"4 Galletas",           icon:"🍪", price:18000 },
  { id:"g2", group:"🍪 Galletas",        name:"6 Galletas",           icon:"🍪", price:25000 },
  { id:"g3", group:"🍪 Galletas",        name:"9 Galletas",           icon:"🍪", price:36000 },
  { id:"p1", group:"🍭 Paletas",         name:"Paleta x1",            icon:"🍭", price:13000 },
  { id:"p2", group:"🍭 Paletas",         name:"Paleta x2",            icon:"🍭", price:21000 },
  { id:"p3", group:"🍭 Paletas",         name:"Paleta x3",            icon:"🍭", price:30000 },
  { id:"f1", group:"🍓 Fresas",          name:"Fresas x7",            icon:"🍓", price:16000 },
  { id:"f2", group:"🍓 Fresas",          name:"Fresas x9",            icon:"🍓", price:20000 },
  { id:"f3", group:"🍓 Fresas",          name:"Fresas x30",           icon:"🍓", price:40000 },
  { id:"l1", group:"🔤 Letras",          name:"Letras x1",            icon:"🔤", price:9000  },
  { id:"l2", group:"🔤 Letras",          name:"Letras x2",            icon:"🔤", price:14000 },
  { id:"l3", group:"🔤 Letras",          name:"Letras x3",            icon:"🔤", price:19000 },
  { id:"c1", group:"🧁 Cupcakes",        name:"Cupcake x1",           icon:"🧁", price:5000  },
  { id:"c2", group:"🧁 Cupcakes",        name:"Cupcakes x10",         icon:"🧁", price:35000 },
  { id:"m1", group:"🌹 Detalle Premium", name:"Premium",              icon:"🌹", price:90000 },
];

/* ─── Storage ────────────────────────────────────────────────────────────── */
const LS_ORDERS   = "bombone_orders_v3";
const LS_PRODUCTS = "bombone_products_v1";

// Migración automática: rescata datos de versiones anteriores
const migrateData = () => {
  const old = localStorage.getItem("bombone_orders_v2");
  if (old && !localStorage.getItem(LS_ORDERS)) {
    localStorage.setItem(LS_ORDERS, old);
  }
};

const loadOrders   = () => { try { migrateData(); const d=localStorage.getItem(LS_ORDERS); return d?JSON.parse(d):[]; } catch{return[];} };
const saveOrders   = (v) => { try { localStorage.setItem(LS_ORDERS,   JSON.stringify(v)); } catch{} };
const loadProducts = () => { try { const d=localStorage.getItem(LS_PRODUCTS); return d?JSON.parse(d):DEFAULT_PRODUCTS; } catch{return DEFAULT_PRODUCTS;} };
const saveProducts = (v) => { try { localStorage.setItem(LS_PRODUCTS, JSON.stringify(v)); } catch{} };

/* ─── Notificaciones ─────────────────────────────────────────────────────── */
const requestNotifPermission = async () => {
  if (!("Notification" in window)) return false;
  if (Notification.permission === "granted") return true;
  return (await Notification.requestPermission()) === "granted";
};
const scheduleNotif = (order) => {
  if (!order.deliveryDate || !("Notification" in window)) return;
  const [y,m,d] = order.deliveryDate.split("-").map(Number);
  const deliveryMs = new Date(y,m-1,d,9,0,0).getTime();
  const now = Date.now();
  const total = order.items.reduce((s,i)=>s+i.price*i.qty,0);
  const fire = (delay, title, body) => {
    if (delay<0) return;
    setTimeout(() => { if (Notification.permission==="granted") new Notification(title,{body,icon:"/icons/icon-192.png"}); }, delay);
  };
  fire(deliveryMs-86400000-now, "⏰ Recordatorio Bomboné", `Mañana entregas el pedido de ${order.client} — ${fmt(total)}`);
  fire(deliveryMs-now,          "🎁 ¡Día de entrega!",    `Hoy es la entrega de ${order.client} — ${fmt(total)}`);
};

/* ─── CSS ────────────────────────────────────────────────────────────────── */
const CSS = `
  *,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
  :root{
    --p50:#fdf2f8;--p100:#fce7f3;--p200:#fbcfe8;--p300:#f9a8d4;
    --p400:#f472b6;--p500:#ec4899;--p600:#db2777;
    --v400:#c084fc;--v500:#a855f7;
    --td:#3d1a2e;--tm:#7e4468;--ts:#c084a8;
    --bg:#fdf2f8;--card:#fff;
    --sh:0 4px 24px rgba(219,39,119,.14);
    --shl:0 8px 40px rgba(219,39,119,.22);
    --rad:18px;--rads:12px;
  }
  html,body{height:100%;font-family:'DM Sans',sans-serif;background:var(--bg);overscroll-behavior:none;-webkit-font-smoothing:antialiased;}
  #root{height:100%;}
  @keyframes fadeUp {from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}
  @keyframes pop    {0%{transform:scale(.8)}60%{transform:scale(1.08)}100%{transform:scale(1)}}
  @keyframes float  {0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
  @keyframes spin   {to{transform:rotate(360deg)}}
  @keyframes slideUp{from{transform:translateY(100%);opacity:0}to{transform:translateY(0);opacity:1}}
  .fu {animation:fadeUp .36s cubic-bezier(.22,1,.36,1) both;}
  .pop{animation:pop .32s cubic-bezier(.22,1,.36,1) both;}
  .fl {animation:float 3s ease-in-out infinite;}
  ::-webkit-scrollbar{width:3px;}
  ::-webkit-scrollbar-thumb{background:var(--p200);border-radius:3px;}

  .card{background:var(--card);border-radius:var(--rad);box-shadow:var(--sh);overflow:hidden;transition:transform .18s,box-shadow .18s;}
  .card:active{transform:scale(.985);}

  .btn{display:flex;align-items:center;justify-content:center;gap:6px;border:none;border-radius:50px;cursor:pointer;font-family:'DM Sans',sans-serif;font-weight:600;transition:transform .15s,box-shadow .15s,opacity .15s;}
  .btn:active{transform:scale(.95);}
  .btn-primary{background:linear-gradient(135deg,var(--p500),var(--v500));color:white;padding:14px 32px;font-size:15px;box-shadow:0 4px 18px rgba(236,72,153,.38);}
  .btn-primary:hover{box-shadow:0 6px 24px rgba(236,72,153,.5);}
  .btn-primary:disabled{opacity:.45;cursor:not-allowed;transform:none;}
  .btn-sm{padding:9px 16px;font-size:13px;background:linear-gradient(135deg,var(--p500),var(--v500));color:white;box-shadow:0 3px 12px rgba(236,72,153,.3);}
  .btn-ghost{background:transparent;border:2px solid var(--p300);color:var(--p600);padding:10px 18px;font-size:13px;}
  .btn-ghost:hover{background:var(--p100);}
  .btn-wa{background:#25d366;color:white;border:none;border-radius:12px;padding:12px;font-size:14px;font-weight:600;font-family:'DM Sans',sans-serif;cursor:pointer;width:100%;display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:14px;}

  .input{display:block;width:100%;font-family:'DM Sans',sans-serif;font-size:14px;border:2px solid var(--p200);border-radius:var(--rads);padding:11px 14px;outline:none;background:white;color:var(--td);transition:border-color .18s,box-shadow .18s;}
  .input:focus{border-color:var(--p400);box-shadow:0 0 0 3px rgba(244,114,182,.18);}
  textarea.input{resize:none;}

  .badge{display:inline-flex;align-items:center;gap:4px;padding:4px 11px;border-radius:50px;font-size:11px;font-weight:600;}

  .tabbar{position:fixed;bottom:0;left:50%;transform:translateX(-50%);width:100%;max-width:430px;background:rgba(255,255,255,.96);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border-top:1.5px solid var(--p100);display:flex;padding:6px 0;padding-bottom:max(env(safe-area-inset-bottom,6px),6px);z-index:100;box-shadow:0 -4px 24px rgba(219,39,119,.1);}
  .tab{flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;cursor:pointer;padding:4px 2px;border:none;background:transparent;color:var(--ts);font-size:10px;font-weight:500;font-family:'DM Sans',sans-serif;transition:color .18s;-webkit-tap-highlight-color:transparent;}
  .tab.on{color:var(--p600);}
  .tab-icon{width:38px;height:38px;border-radius:13px;display:flex;align-items:center;justify-content:center;font-size:21px;transition:background .18s,transform .18s;}
  .tab.on .tab-icon{background:var(--p100);transform:scale(1.1);}

  .hero{background:linear-gradient(135deg,#ec4899,#a855f7);padding:56px 20px 28px;margin-bottom:20px;position:relative;overflow:hidden;}
  .hero::before{content:'';position:absolute;inset:0;background:radial-gradient(ellipse at 80% 0%,rgba(255,255,255,.12) 0%,transparent 65%);}

  .order-card{padding:15px 16px;margin-bottom:11px;cursor:pointer;border-left:4px solid var(--p300);transition:transform .18s,box-shadow .18s;}
  .order-card:hover{transform:translateY(-2px);box-shadow:var(--shl);}

  .stat{padding:14px 10px;text-align:center;box-shadow:none !important;}

  .overlay{position:fixed;inset:0;background:rgba(61,26,46,.48);z-index:200;display:flex;align-items:flex-end;backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);}
  .modal-sheet{background:white;border-radius:24px 24px 0 0;width:100%;max-height:90dvh;overflow-y:auto;padding:20px 20px 40px;animation:slideUp .3s cubic-bezier(.22,1,.36,1);}
  .modal-handle{width:40px;height:4px;background:var(--p200);border-radius:4px;margin:0 auto 18px;}

  .prod-btn{padding:14px 8px;border-radius:15px;border:2px solid var(--p200);background:white;cursor:pointer;text-align:center;transition:all .18s;font-family:'DM Sans',sans-serif;}
  .prod-btn.sel{border-color:var(--p500);background:var(--p50);}
  .prod-btn:active{transform:scale(.93);}

  .status-pill{flex:1;padding:10px 4px;border-radius:12px;border:2px solid var(--p200);background:white;color:var(--tm);font-size:11px;font-weight:600;cursor:pointer;font-family:'DM Sans',sans-serif;transition:all .18s;text-align:center;}
  .status-pill.sel{border-color:var(--p500);}

  .qty-btn{width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:700;cursor:pointer;transition:transform .12s;border:none;}
  .qty-btn:active{transform:scale(.88);}
  .qty-minus{background:white;border:2px solid var(--p300) !important;color:var(--p600);}
  .qty-plus{background:var(--p500);color:white;}
  .qty-del{background:#fee2e2;color:#ef4444;font-size:13px;}

  .cal-day{aspect-ratio:1;display:flex;flex-direction:column;align-items:center;justify-content:center;border-radius:10px;cursor:pointer;border:2px solid transparent;transition:all .15s;gap:2px;}
  .cal-day:hover{background:var(--p50);}
  .cal-day.today{border-color:var(--p400);background:var(--p50);}
  .cal-day.sel{background:var(--p500) !important;border-color:var(--p500) !important;}
  .cal-day.sel span{color:white !important;}

  .chip{padding:7px 14px;border-radius:50px;cursor:pointer;font-size:13px;font-weight:600;font-family:'DM Sans',sans-serif;border:2px solid var(--p200);background:white;color:var(--tm);transition:all .15s;-webkit-tap-highlight-color:transparent;}
  .chip.on{background:var(--p500);border-color:var(--p500);color:white;}

  .sumbox{background:linear-gradient(135deg,var(--p50),#f3e8ff);border-radius:var(--rad);padding:18px 16px;margin-bottom:14px;}

  .install-banner{position:fixed;top:0;left:50%;transform:translateX(-50%);width:100%;max-width:430px;background:linear-gradient(135deg,var(--p500),var(--v500));color:white;padding:12px 16px;display:flex;align-items:center;gap:10px;z-index:150;font-family:'DM Sans',sans-serif;font-size:13px;}
  .install-banner button{background:white;color:var(--p600);border:none;border-radius:20px;padding:6px 14px;font-weight:700;font-size:12px;cursor:pointer;font-family:'DM Sans',sans-serif;}
  .install-banner .ix{background:transparent;color:white;font-size:16px;margin-left:auto;}

  .notif-alert{background:linear-gradient(135deg,#fef3c7,#fde68a);border:2px solid #f59e0b;border-radius:14px;padding:12px 14px;margin-bottom:14px;display:flex;align-items:center;gap:10px;}
  .delivery-tag{background:#dbeafe;border-radius:8px;padding:3px 9px;font-size:11px;font-weight:600;color:#3730a3;display:inline-flex;align-items:center;gap:4px;margin-top:4px;}
`;

/* ─── Atoms ──────────────────────────────────────────────────────────────── */
const Label = ({text}) => <p style={{fontSize:12,color:"var(--ts)",marginBottom:5,fontWeight:500}}>{text}</p>;
const SecTitle = ({children}) => <p style={{fontWeight:600,color:"var(--tm)",marginBottom:12,fontSize:14}}>{children}</p>;

function EmptyState({emoji,title,sub}) {
  return (
    <div style={{textAlign:"center",padding:"60px 20px",color:"var(--ts)"}}>
      <p className="fl" style={{fontSize:62}}>{emoji}</p>
      <p style={{fontFamily:"'Playfair Display',serif",fontSize:20,marginTop:14,color:"var(--tm)"}}>{title}</p>
      {sub && <p style={{fontSize:14,marginTop:6}}>{sub}</p>}
    </div>
  );
}

function Modal({open,onClose,title,children}) {
  useEffect(()=>{ document.body.style.overflow=open?"hidden":""; return()=>{document.body.style.overflow="";}; },[open]);
  if (!open) return null;
  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal-sheet" style={{maxWidth:430,margin:"0 auto"}} onClick={e=>e.stopPropagation()}>
        <div className="modal-handle"/>
        {title && <h2 style={{fontFamily:"'Playfair Display',serif",fontSize:22,color:"var(--td)",marginBottom:18}}>{title}</h2>}
        {children}
      </div>
    </div>
  );
}

/* ─── Toast ──────────────────────────────────────────────────────────────── */
function Toast({toasts}) {
  return (
    <div style={{position:"fixed",top:16,left:"50%",transform:"translateX(-50%)",zIndex:999,display:"flex",flexDirection:"column",gap:8,width:"90%",maxWidth:400,pointerEvents:"none"}}>
      {toasts.map(t => (
        <div key={t.id} className="fu" style={{
          background: t.type==="warn"?"#fef3c7":t.type==="error"?"#fee2e2":"linear-gradient(135deg,#ec4899,#a855f7)",
          color: t.type==="warn"?"#92400e":t.type==="error"?"#ef4444":"white",
          padding:"12px 18px",borderRadius:14,fontSize:13,fontWeight:600,
          boxShadow:"0 4px 20px rgba(0,0,0,.15)",display:"flex",alignItems:"center",gap:8
        }}>
          <span style={{fontSize:18}}>{t.icon}</span> {t.message}
        </div>
      ))}
    </div>
  );
}

/* ─── OrderCard ──────────────────────────────────────────────────────────── */
function OrderCard({order,onTap,delay=0}) {
  const total = order.items.reduce((s,i)=>s+i.price*i.qty,0);
  const canceled = order.status==="cancelado";
  return (
    <div className="card order-card fu" style={{borderLeftColor:STATUS_COLOR[order.status]||"#ccc",animationDelay:`${delay}ms`}} onClick={()=>onTap?.(order)}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:8}}>
        <div style={{minWidth:0}}>
          <p style={{fontFamily:"'Playfair Display',serif",fontWeight:700,fontSize:15,color:"var(--td)",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{order.client}</p>
          <p style={{fontSize:12,color:"var(--ts)",marginTop:2}}>📱 {order.whatsapp}</p>
          <p style={{fontSize:12,color:"var(--ts)"}}>🕐 {order.time} · {fmtDate(order.date)}</p>
          {order.deliveryDate && <span className="delivery-tag">📅 Entrega: {fmtDate(order.deliveryDate)}</span>}
        </div>
        <div style={{textAlign:"right",flexShrink:0}}>
          <span className="badge" style={{background:`${STATUS_COLOR[order.status]}33`,color:"var(--tm)"}}>{STATUS_EMOJI[order.status]} {STATUS_LABEL[order.status]}</span>
          <p style={{fontFamily:"'Playfair Display',serif",fontSize:17,fontWeight:700,color:canceled?"#ef4444":"var(--p600)",marginTop:5,textDecoration:canceled?"line-through":"none"}}>{fmt(total)}</p>
        </div>
      </div>
      <div style={{marginTop:10,display:"flex",flexWrap:"wrap",gap:5}}>
        {order.items.map((it,i)=><span key={i} style={{background:"var(--p50)",border:"1px solid var(--p200)",borderRadius:8,padding:"3px 9px",fontSize:12,color:"var(--tm)"}}>{it.icon} {it.name} ×{it.qty}</span>)}
      </div>
      {order.note && <p style={{fontSize:12,color:"var(--ts)",marginTop:8}}>📝 {order.note}</p>}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   HOME
═══════════════════════════════════════════════════════════════════════════ */
function HomePage({orders}) {
  const todayStr    = today();
  const todayActive = orders.filter(o=>o.date===todayStr && o.status!=="cancelado");
  const pending     = todayActive.filter(o=>o.status==="pendiente");
  const done        = todayActive.filter(o=>o.status!=="pendiente");
  const total       = todayActive.reduce((s,o)=>s+o.items.reduce((a,i)=>a+i.price*i.qty,0),0);
  const delivToday  = orders.filter(o=>o.deliveryDate===todayStr && o.status!=="cancelado" && o.status!=="entregado");

  return (
    <div>
      <div className="hero">
        <div style={{position:"absolute",top:-30,right:-20,fontSize:140,opacity:.06,lineHeight:1,pointerEvents:"none"}}>🍫</div>
        <div style={{textAlign:"center",position:"relative"}}>
          
        <img className="fl"
         src={process.env.PUBLIC_URL + "/icons/lo.png"} 
         alt="Bomboné"
         style={{ width: 150, height: 150, objectFit: "contain" }}
         />
          <p style={{color:"rgba(255,255,255,.8)",fontSize:13,marginTop:2}}>chocolates con amor 💕</p>
        </div>
        <div style={{background:"rgba(255,255,255,.16)",borderRadius:18,padding:"16px 24px",marginTop:22,textAlign:"center",backdropFilter:"blur(8px)"}}>
          <p style={{color:"rgba(255,255,255,.8)",fontSize:12}}>{new Date().toLocaleDateString("es-ES",{weekday:"long",day:"2-digit",month:"long"})}</p>
          <p style={{fontFamily:"'Playfair Display',serif",color:"white",fontSize:30,fontWeight:900,marginTop:2}}>{fmt(total)}</p>
          <p style={{color:"rgba(255,255,255,.75)",fontSize:12,marginTop:2}}>{todayActive.length} pedidos hoy</p>
        </div>
      </div>

      <div style={{padding:"0 14px"}}>
        {delivToday.length>0 && (
          <div className="notif-alert fu">
            <span style={{fontSize:26}}>🔔</span>
            <div>
              <p style={{fontWeight:700,fontSize:13,color:"#92400e"}}>¡{delivToday.length} entrega{delivToday.length>1?"s":""} programada{delivToday.length>1?"s":""} hoy!</p>
              <p style={{fontSize:12,color:"#78350f"}}>{delivToday.map(o=>o.client).join(", ")}</p>
            </div>
          </div>
        )}

        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:9,marginBottom:22}}>
          {[
            {label:"Total",     val:todayActive.length,                               icon:"📦",bg:"#fce7f3"},
            {label:"Pendientes",val:pending.length,                                   icon:"⏳",bg:"#fef3c7"},
            {label:"Entregados",val:done.filter(o=>o.status==="entregado").length,    icon:"🎁",bg:"#d1fae5"},
          ].map((s,i)=>(
            <div key={i} className="card stat fu" style={{animationDelay:`${i*80}ms`,background:s.bg,boxShadow:"none"}}>
              <p style={{fontSize:26}}>{s.icon}</p>
              <p style={{fontFamily:"'Playfair Display',serif",fontSize:22,fontWeight:700,color:"var(--td)"}}>{s.val}</p>
              <p style={{fontSize:10,color:"var(--tm)",marginTop:1}}>{s.label}</p>
            </div>
          ))}
        </div>

        {pending.length>0 && (<><h3 style={{fontFamily:"'Playfair Display',serif",color:"var(--td)",marginBottom:12,fontSize:18}}>⏳ Pendientes</h3>{pending.map((o,i)=><OrderCard key={o.id} order={o} delay={i*55}/>)}</>)}
        {done.length>0 && (<><h3 style={{fontFamily:"'Playfair Display',serif",color:"var(--td)",marginBottom:12,fontSize:18,marginTop:pending.length>0?8:0}}>✅ Historial del día</h3>{done.map((o,i)=><OrderCard key={o.id} order={o} delay={i*55}/>)}</>)}
        {todayActive.length===0 && <EmptyState emoji="🍬" title="Sin pedidos hoy" sub="¡Crea el primer pedido del día!"/>}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   ORDERS
═══════════════════════════════════════════════════════════════════════════ */
function OrdersPage({orders,onUpdate,addToast}) {
  const [filter,   setFilter]   = useState("all");
  const [selected, setSelected] = useState(null);
  const [editPhone,setEditPhone]= useState(false);
  const [phoneVal, setPhoneVal] = useState("");

  const filtered = orders
    .filter(o=>filter==="all"||o.status===filter)
    .sort((a,b)=>b.date.localeCompare(a.date)||b.time.localeCompare(a.time));

  const changeStatus = (id, status) => {
    const order = orders.find(o=>o.id===id);
    onUpdate(id,{status});
    setSelected(prev=>prev?{...prev,status}:null);
    if (status==="realizado" && order) {
      addToast({icon:"💬",message:`Abriendo WhatsApp para ${order.client}...`,type:"info"});
      setTimeout(()=>openWhatsApp(order.whatsapp, buildWaMsg({...order,status})),800);
    }
    if (status==="cancelado") addToast({icon:"❌",message:"Pedido cancelado — excluido del total",type:"warn"});
  };

  const savePhone = () => {
    if (!phoneVal.trim()) return;
    onUpdate(selected.id,{whatsapp:phoneVal.trim()});
    setSelected(p=>({...p,whatsapp:phoneVal.trim()}));
    setEditPhone(false);
    addToast({icon:"✅",message:"Número actualizado",type:"info"});
  };

  return (
    <div>
      <div className="hero" style={{background:"linear-gradient(135deg,#fb7185,#f472b6)"}}>
        <h1 style={{fontFamily:"'Playfair Display',serif",color:"white",fontSize:28,position:"relative"}}>📦 Pedidos</h1>
        <p style={{color:"rgba(255,255,255,.8)",fontSize:13,marginTop:3,position:"relative"}}>{orders.length} pedidos registrados</p>
      </div>

      <div style={{padding:"0 14px"}}>
        <div style={{display:"flex",gap:7,marginBottom:16,overflowX:"auto",paddingBottom:4}}>
          {[["all","🧾 Todos"],["pendiente","⏳ Pend."],["realizado","✅ Real."],["entregado","🎁 Entr."],["cancelado","❌ Canc."]].map(([v,l])=>(
            <button key={v} className={`chip ${filter===v?"on":""}`} onClick={()=>setFilter(v)} style={{whiteSpace:"nowrap"}}>{l}</button>
          ))}
        </div>
        {filtered.length===0
          ? <EmptyState emoji="🍬" title="Sin pedidos aquí"/>
          : filtered.map((o,i)=><OrderCard key={o.id} order={o} delay={i*40} onTap={o=>{setSelected(o);setPhoneVal(o.whatsapp);setEditPhone(false);}}/>)
        }
      </div>

      <Modal open={!!selected} onClose={()=>setSelected(null)} title="Detalle del Pedido">
        {selected && (
          <div>
            {/* 4 estados en 2x2 */}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:18}}>
              {["pendiente","realizado","entregado","cancelado"].map(s=>(
                <button key={s} className={`status-pill ${selected.status===s?"sel":""}`}
                  style={{background:selected.status===s?STATUS_COLOR[s]:"white"}}
                  onClick={()=>changeStatus(selected.id,s)}>
                  {STATUS_EMOJI[s]} {STATUS_LABEL[s]}
                </button>
              ))}
            </div>

            {/* Info cliente */}
            <div style={{background:"var(--p50)",borderRadius:14,padding:14,marginBottom:14}}>
              <p style={{fontFamily:"'Playfair Display',serif",fontWeight:700,fontSize:17,color:"var(--td)"}}>{selected.client}</p>
              {editPhone ? (
                <div style={{display:"flex",gap:8,marginTop:8}}>
                  <input className="input" value={phoneVal} onChange={e=>setPhoneVal(e.target.value)} type="tel" style={{flex:1}}/>
                  <button className="btn btn-sm" style={{flexShrink:0,padding:"0 14px"}} onClick={savePhone}>✓</button>
                  <button className="btn btn-ghost" style={{flexShrink:0,padding:"0 12px",fontSize:12}} onClick={()=>setEditPhone(false)}>✕</button>
                </div>
              ) : (
                <div style={{display:"flex",alignItems:"center",gap:8,marginTop:4}}>
                  <p style={{fontSize:13,color:"var(--ts)"}}>📱 {selected.whatsapp}</p>
                  <button onClick={()=>setEditPhone(true)} style={{background:"var(--p100)",border:"none",borderRadius:8,padding:"3px 10px",fontSize:11,fontWeight:600,color:"var(--p600)",cursor:"pointer"}}>✏️ Editar</button>
                </div>
              )}
              <p style={{fontSize:13,color:"var(--ts)",marginTop:4}}>📅 {fmtDate(selected.date)} · {selected.time}</p>
              {selected.deliveryDate && <p style={{fontSize:13,color:"#6366f1",marginTop:4,fontWeight:600}}>🚚 Entrega: {fmtDate(selected.deliveryDate)}</p>}
            </div>

            {/* WhatsApp */}
            <button className="btn-wa" onClick={()=>openWhatsApp(selected.whatsapp, buildWaMsg(selected))}>
              💬 Enviar mensaje por WhatsApp
            </button>

            <SecTitle>Productos</SecTitle>
            {selected.items.map((it,i)=>(
              <div key={i} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"11px 0",borderBottom:"1px solid var(--p100)"}}>
                <p style={{fontSize:14,color:"var(--td)"}}>{it.icon} {it.name} <span style={{color:"var(--ts)"}}>×{it.qty}</span></p>
                <p style={{fontWeight:700,color:"var(--p600)",fontSize:14}}>{fmt(it.price*it.qty)}</p>
              </div>
            ))}
            {selected.note && <p style={{fontSize:13,color:"var(--ts)",marginTop:12,padding:11,background:"var(--p50)",borderRadius:10}}>📝 {selected.note}</p>}
            <div style={{display:"flex",justifyContent:"space-between",marginTop:18,paddingTop:14,borderTop:"2px solid var(--p100)"}}>
              <p style={{fontFamily:"'Playfair Display',serif",fontSize:18,fontWeight:700,color:"var(--td)"}}>Total</p>
              <p style={{fontFamily:"'Playfair Display',serif",fontSize:24,fontWeight:900,color:selected.status==="cancelado"?"#ef4444":"var(--p600)",textDecoration:selected.status==="cancelado"?"line-through":"none"}}>
                {fmt(selected.items.reduce((s,i)=>s+i.price*i.qty,0))}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   CLIENTS
═══════════════════════════════════════════════════════════════════════════ */
function ClientsPage({orders}) {
  const [search,   setSearch]   = useState("");
  const [selected, setSelected] = useState(null);

  // Teléfono como ID único
  const clientMap = {};
  orders.forEach(o => {
    const key = o.whatsapp.replace(/\D/g,"");
    if (!clientMap[key]) clientMap[key] = {name:o.client, whatsapp:o.whatsapp, orders:[]};
    clientMap[key].orders.push(o);
  });

  const list = Object.values(clientMap)
    .filter(c=>c.name.toLowerCase().includes(search.toLowerCase())||c.whatsapp.includes(search))
    .sort((a,b)=>b.orders.length-a.orders.length);

  return (
    <div>
      <div className="hero" style={{background:"linear-gradient(135deg,#f9a8d4,#c084fc)"}}>
        <h1 style={{fontFamily:"'Playfair Display',serif",color:"white",fontSize:28,position:"relative"}}>👥 Clientes</h1>
        <p style={{color:"rgba(255,255,255,.8)",fontSize:13,marginTop:3,position:"relative"}}>{list.length} clientes registrados</p>
      </div>
      <div style={{padding:"0 14px"}}>
        <input className="input" placeholder="🔍 Buscar cliente..." value={search} onChange={e=>setSearch(e.target.value)} style={{marginBottom:16}}/>
        {list.length===0
          ? <EmptyState emoji="👥" title="Sin clientes aún" sub="Los clientes aparecerán al crear pedidos"/>
          : list.map((c,i)=>{
            const active = c.orders.filter(o=>o.status!=="cancelado");
            const total  = active.reduce((s,o)=>s+o.items.reduce((a,it)=>a+it.price*it.qty,0),0);
            return (
              <div key={c.whatsapp} className="card fu" style={{padding:16,marginBottom:11,cursor:"pointer",animationDelay:`${i*55}ms`}} onClick={()=>setSelected(c)}>
                <div style={{display:"flex",alignItems:"center",gap:12}}>
                  <div style={{width:48,height:48,borderRadius:"50%",flexShrink:0,background:"linear-gradient(135deg,#f9a8d4,#c084fc)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:20,color:"white",fontWeight:700,fontFamily:"'Playfair Display',serif"}}>
                    {c.name[0].toUpperCase()}
                  </div>
                  <div style={{flex:1,minWidth:0}}>
                    <p style={{fontFamily:"'Playfair Display',serif",fontWeight:700,fontSize:15,color:"var(--td)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{c.name}</p>
                    <p style={{fontSize:12,color:"var(--ts)",marginTop:2}}>📱 {c.whatsapp}</p>
                  </div>
                  <div style={{textAlign:"right",flexShrink:0}}>
                    <p style={{fontFamily:"'Playfair Display',serif",fontSize:16,fontWeight:700,color:"var(--p600)"}}>{fmt(total)}</p>
                    <p style={{fontSize:11,color:"var(--ts)"}}>{active.length} pedidos</p>
                  </div>
                </div>
              </div>
            );
          })
        }
      </div>
      <Modal open={!!selected} onClose={()=>setSelected(null)} title={selected?.name}>
        {selected && (
          <>
            <div style={{display:"flex",gap:8,marginBottom:18,flexWrap:"wrap"}}>
              <a href={`https://wa.me/${selected.whatsapp.replace(/\D/g,"")}`} target="_blank" rel="noreferrer"
                style={{display:"inline-flex",alignItems:"center",gap:6,background:"#25d366",color:"white",textDecoration:"none",borderRadius:50,padding:"9px 18px",fontSize:13,fontWeight:600,fontFamily:"'DM Sans',sans-serif"}}>
                💬 WhatsApp
              </a>
              <span style={{fontSize:14,color:"var(--ts)",display:"flex",alignItems:"center"}}>📱 {selected.whatsapp}</span>
            </div>
            <SecTitle>Historial de pedidos</SecTitle>
            {selected.orders.sort((a,b)=>b.date.localeCompare(a.date)).map(o=>{
              const t=o.items.reduce((s,i)=>s+i.price*i.qty,0);
              return (
                <div key={o.id} style={{background:"var(--p50)",borderRadius:12,padding:13,marginBottom:10,borderLeft:`3px solid ${STATUS_COLOR[o.status]||"#ccc"}`}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                    <p style={{fontSize:12,color:"var(--tm)"}}>📅 {fmtDate(o.date)} · {o.time}</p>
                    <span className="badge" style={{background:`${STATUS_COLOR[o.status]}33`,color:"var(--tm)"}}>{STATUS_EMOJI[o.status]} {STATUS_LABEL[o.status]}</span>
                  </div>
                  <div style={{marginTop:8,display:"flex",flexWrap:"wrap",gap:4}}>
                    {o.items.map((it,ii)=><span key={ii} style={{background:"white",border:"1px solid var(--p200)",borderRadius:6,padding:"2px 8px",fontSize:12}}>{it.icon} {it.name} ×{it.qty}</span>)}
                  </div>
                  <p style={{fontFamily:"'Playfair Display',serif",fontSize:16,fontWeight:700,color:o.status==="cancelado"?"#ef4444":"var(--p600)",marginTop:8,textAlign:"right",textDecoration:o.status==="cancelado"?"line-through":"none"}}>{fmt(t)}</p>
                </div>
              );
            })}
          </>
        )}
      </Modal>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   NEW ORDER
═══════════════════════════════════════════════════════════════════════════ */
function NewOrderPage({onSave,products,onSaveProduct,addToast}) {
  const [client, setClient]   = useState("");
  const [phone,  setPhone]    = useState("");
  const [items,  setItems]    = useState([]);
  const [note,   setNote]     = useState("");
  const [status, setStatus]   = useState("pendiente");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [saving, setSaving]   = useState(false);
  const [done,   setDone]     = useState(false);
  const [savedClient, setSavedClient] = useState("");

  // Panel agregar producto
  const [showAdd, setShowAdd] = useState(false);
  const [newProd, setNewProd] = useState({name:"",price:"",qty:1,icon:"✨",group:""});
  const [useNewGroup, setUseNewGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");

  const addToCart = useCallback((p) => {
    setItems(prev=>{
      const idx=prev.findIndex(i=>i.id===p.id);
      if (idx>=0){const n=[...prev];n[idx]={...n[idx],qty:n[idx].qty+1};return n;}
      return [...prev,{...p,qty:1}];
    });
  },[]);

  const removeItem = (id) => setItems(p=>p.filter(i=>i.id!==id));
  const changeQty  = (id,d) => setItems(p=>p.map(i=>i.id===id?{...i,qty:Math.max(1,i.qty+d)}:i));

  const groups = [...new Set(products.map(p=>p.group))];
  const grouped = products.reduce((acc,p)=>{if(!acc[p.group])acc[p.group]=[];acc[p.group].push(p);return acc;},{});

  const resolvedGroup = useNewGroup ? (newGroupName.trim()||"✨ Personalizados") : (newProd.group||groups[0]||"✨ Personalizados");

  const handleAddToCart = () => {
    if (!newProd.name.trim()||!newProd.price) return;
    const id=`cx_${Date.now()}`;
    addToCart({id,name:newProd.name.trim(),icon:newProd.icon||"✨",price:Number(newProd.price),qty:newProd.qty,group:resolvedGroup});
    setNewProd({name:"",price:"",qty:1,icon:"✨",group:""});
    setNewGroupName(""); setUseNewGroup(false); setShowAdd(false);
  };

  const handleSaveAndAddToCart = () => {
    if (!newProd.name.trim()||!newProd.price) return;
    const id=`cp_${Date.now()}`;
    const prod={id,name:newProd.name.trim(),icon:newProd.icon||"✨",price:Number(newProd.price),group:resolvedGroup};
    onSaveProduct(prod);
    addToast({icon:"🍬",message:`"${prod.name}" guardado en el catálogo`,type:"info"});
    addToCart({...prod,qty:newProd.qty});
    setNewProd({name:"",price:"",qty:1,icon:"✨",group:""});
    setNewGroupName(""); setUseNewGroup(false); setShowAdd(false);
  };

  const total   = items.reduce((s,i)=>s+i.price*i.qty,0);
  const canSave = client.trim()&&phone.trim()&&items.length>0;

  const handleSave = () => {
    if (!canSave) return;
    setSaving(true);
    const now = new Date();
    const order = {
      id:Date.now().toString(),
      client:client.trim(), whatsapp:phone.trim(),
      items, note:note.trim(), status, deliveryDate,
      date:today(),
      time:now.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"}),
    };
    setTimeout(()=>{
      onSave(order);
      if (deliveryDate) {
        requestNotifPermission().then(ok=>{
          if (ok){scheduleNotif(order);addToast({icon:"🔔",message:"Recordatorios programados",type:"info"});}
          else addToast({icon:"⚠️",message:"Activa notificaciones para recordatorios",type:"warn"});
        });
      }
      setSavedClient(client.trim());
      setSaving(false); setDone(true);
      setTimeout(()=>{
        setDone(false);
        setClient(""); setPhone(""); setItems([]); setNote(""); setStatus("pendiente"); setDeliveryDate("");
      },2200);
    },600);
  };

  if (done) return (
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",height:"80vh",gap:16,padding:20}}>
      <div className="pop" style={{fontSize:88}}>🎉</div>
      <h2 style={{fontFamily:"'Playfair Display',serif",color:"var(--p600)",fontSize:28,textAlign:"center"}}>¡Pedido guardado!</h2>
      <p style={{color:"var(--ts)",textAlign:"center"}}>El pedido de <strong style={{color:"var(--tm)"}}>{savedClient}</strong> fue registrado con éxito</p>
    </div>
  );

  return (
    <div>
      <div className="hero" style={{background:"linear-gradient(135deg,#c084fc,#f9a8d4)"}}>
        <h1 style={{fontFamily:"'Playfair Display',serif",color:"white",fontSize:28,position:"relative"}}>✨ Nuevo Pedido</h1>
        <p style={{color:"rgba(255,255,255,.8)",fontSize:13,marginTop:3,position:"relative"}}>Crea un pedido con amor 💕</p>
      </div>

      <div style={{padding:"0 14px",paddingBottom:160}}>
        {/* Cliente */}
        <div className="card" style={{padding:16,marginBottom:14}}>
          <SecTitle>👤 Datos del cliente</SecTitle>
          <div style={{marginBottom:12}}><Label text="Nombre"/><input className="input" placeholder="Nombre completo" value={client} onChange={e=>setClient(e.target.value)}/></div>
          <div><Label text="WhatsApp"/><input className="input" placeholder="📱 +57 300 0000000" type="tel" value={phone} onChange={e=>setPhone(e.target.value)}/></div>
        </div>

        {/* Fecha entrega */}
        <div className="card" style={{padding:16,marginBottom:14}}>
          <SecTitle>📅 Fecha de entrega <span style={{fontWeight:400,fontSize:12,color:"var(--ts)"}}>(opcional)</span></SecTitle>
          <input className="input" type="date" value={deliveryDate} min={today()} onChange={e=>setDeliveryDate(e.target.value)}/>
          {deliveryDate && <p style={{fontSize:12,color:"#6366f1",marginTop:8,fontWeight:600}}>🔔 Recordatorio 1 día antes y el día de entrega</p>}
        </div>

        {/* Productos por grupos */}
        <div className="card" style={{padding:16,marginBottom:14}}>
          <SecTitle>🍫 Seleccionar productos</SecTitle>
          {Object.entries(grouped).map(([group,prods])=>(
            <div key={group} style={{marginBottom:16}}>
              <p style={{fontWeight:700,color:"var(--tm)",fontSize:13,marginBottom:8,paddingBottom:6,borderBottom:"1px solid var(--p100)"}}>{group}</p>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
                {prods.map((p,i)=>{
                  const inCart=items.find(it=>it.id===p.id);
                  return (
                    <button key={p.id} className={`prod-btn fu ${inCart?"sel":""}`} style={{animationDelay:`${i*55}ms`}} onClick={()=>addToCart(p)}>
                      <p style={{fontSize:32,marginBottom:5}}>{p.icon}</p>
                      <p style={{fontSize:12,fontWeight:600,color:"var(--td)",lineHeight:1.3}}>{p.name}</p>
                      <p style={{fontSize:12,color:"var(--p600)",fontWeight:700,marginTop:4}}>{fmt(p.price)}</p>
                      {inCart && <p style={{fontSize:11,color:"var(--p500)",marginTop:3}}>×{inCart.qty} en pedido</p>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Agregar producto personalizado */}
          <button className="btn btn-ghost" style={{width:"100%",marginTop:4}} onClick={()=>setShowAdd(v=>!v)}>
            ✨ Agregar producto {showAdd?"▲":"▼"}
          </button>
          {showAdd && (
            <div className="fu" style={{marginTop:12,background:"var(--p50)",borderRadius:12,padding:14}}>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:10}}>
                <div><Label text="Nombre"/><input className="input" placeholder="Ej: Trufas" value={newProd.name} onChange={e=>setNewProd(p=>({...p,name:e.target.value}))}/></div>
                <div><Label text="Precio"/><input className="input" placeholder="0" type="number" value={newProd.price} onChange={e=>setNewProd(p=>({...p,price:e.target.value}))}/></div>
              </div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:10}}>
                <div>
                  <Label text="Emoji"/>
                  <input className="input" placeholder="✨" value={newProd.icon} onChange={e=>setNewProd(p=>({...p,icon:e.target.value}))}/>
                </div>
                <div>
                  <Label text="Cantidad"/>
                  <div style={{display:"flex",alignItems:"center",gap:10,marginTop:6}}>
                    <button className="qty-btn qty-minus" onClick={()=>setNewProd(p=>({...p,qty:Math.max(1,p.qty-1)}))}>−</button>
                    <span style={{fontWeight:700,fontSize:16,color:"var(--td)",minWidth:20,textAlign:"center"}}>{newProd.qty}</span>
                    <button className="qty-btn qty-plus" onClick={()=>setNewProd(p=>({...p,qty:p.qty+1}))}>+</button>
                  </div>
                </div>
              </div>

              <Label text="Grupo"/>
              <div style={{display:"flex",gap:8,marginBottom:10}}>
                <button className={`chip ${!useNewGroup?"on":""}`} onClick={()=>setUseNewGroup(false)}>Existente</button>
                <button className={`chip ${useNewGroup?"on":""}`}  onClick={()=>setUseNewGroup(true)}>+ Nuevo grupo</button>
              </div>
              {useNewGroup
                ? <input className="input" placeholder="Nombre del grupo" value={newGroupName} onChange={e=>setNewGroupName(e.target.value)} style={{marginBottom:10}}/>
                : <select className="input" value={newProd.group||groups[0]||""} onChange={e=>setNewProd(p=>({...p,group:e.target.value}))} style={{marginBottom:10}}>
                    {groups.map(g=><option key={g} value={g}>{g}</option>)}
                  </select>
              }
              <div style={{display:"flex",gap:8}}>
                <button className="btn btn-sm" style={{flex:1}} onClick={handleAddToCart}>+ Al pedido</button>
                <button className="btn" style={{flex:1,background:"linear-gradient(135deg,#6366f1,#a855f7)",color:"white",padding:"9px 12px",fontSize:12,fontWeight:600,borderRadius:50}} onClick={handleSaveAndAddToCart}>💾 Guardar en catálogo</button>
              </div>
            </div>
          )}
        </div>

        {/* Carrito */}
        {items.length>0 && (
          <div className="card fu" style={{padding:16,marginBottom:14}}>
            <SecTitle>🛒 Resumen del pedido</SecTitle>
            {items.map(it=>(
              <div key={it.id} style={{display:"flex",alignItems:"center",padding:"11px 0",borderBottom:"1px solid var(--p100)",gap:10}}>
                <span style={{fontSize:24,flexShrink:0}}>{it.icon}</span>
                <div style={{flex:1,minWidth:0}}>
                  <p style={{fontSize:13,fontWeight:600,color:"var(--td)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{it.name}</p>
                  <p style={{fontSize:11,color:"var(--ts)"}}>{fmt(it.price)} c/u</p>
                </div>
                <div style={{display:"flex",alignItems:"center",gap:5,flexShrink:0}}>
                  <button className="qty-btn qty-minus" onClick={()=>changeQty(it.id,-1)}>−</button>
                  <span style={{fontWeight:700,minWidth:18,textAlign:"center",fontSize:14}}>{it.qty}</span>
                  <button className="qty-btn qty-plus" onClick={()=>changeQty(it.id,1)}>+</button>
                  <button className="qty-btn qty-del" onClick={()=>removeItem(it.id)}>✕</button>
                </div>
              </div>
            ))}
            <div style={{display:"flex",justifyContent:"space-between",marginTop:14}}>
              <p style={{fontFamily:"'Playfair Display',serif",fontSize:18,fontWeight:700,color:"var(--td)"}}>Total</p>
              <p style={{fontFamily:"'Playfair Display',serif",fontSize:24,fontWeight:900,color:"var(--p600)"}}>{fmt(total)}</p>
            </div>
          </div>
        )}

        {/* Nota */}
        <div className="card" style={{padding:16,marginBottom:14}}>
          <SecTitle>📝 Nota del pedido</SecTitle>
          <textarea className="input" rows={3} placeholder="Especificaciones especiales, mensaje, etc..." value={note} onChange={e=>setNote(e.target.value)}/>
        </div>

        {/* Estado */}
        <div className="card" style={{padding:16,marginBottom:14}}>
          <SecTitle>🎯 Estado del pedido</SecTitle>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            {["pendiente","realizado","entregado","cancelado"].map(s=>(
              <button key={s} className={`status-pill ${status===s?"sel":""}`}
                style={{background:status===s?STATUS_COLOR[s]:"white"}}
                onClick={()=>setStatus(s)}>
                {STATUS_EMOJI[s]} {STATUS_LABEL[s]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Botón guardar fijo */}
      <div style={{position:"fixed",bottom:72,left:"50%",transform:"translateX(-50%)",width:"100%",maxWidth:430,padding:"12px 14px",background:"linear-gradient(to top,var(--bg) 75%,transparent)",zIndex:50}}>
        <button className="btn btn-primary" style={{width:"100%",padding:"16px",fontSize:16}} disabled={!canSave||saving} onClick={handleSave}>
          {saving?<><span style={{animation:"spin 1s linear infinite",display:"inline-block"}}>⏳</span> Guardando...</>:"💾 Guardar Pedido"}
        </button>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   CALENDAR
═══════════════════════════════════════════════════════════════════════════ */
function CalendarPage({orders}) {
  const [view,    setView]    = useState("month");
  const [selDate, setSelDate] = useState(new Date());

  const y=selDate.getFullYear(), m=selDate.getMonth();
  const selStr=`${y}-${String(m+1).padStart(2,"0")}-${String(selDate.getDate()).padStart(2,"0")}`;
  const MONTHS=["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
  const DS=["L","M","X","J","V","S","D"];

  const active = orders.filter(o=>o.status!=="cancelado");
  const forDate  = (d) => active.filter(o=>o.date===d);
  const forMonth = (yy,mm) => active.filter(o=>{const d=new Date(o.date+"T12:00:00");return d.getFullYear()===yy&&d.getMonth()===mm;});
  const weekOf   = (d) => {
    const dt=new Date(d), dow=(dt.getDay()+6)%7;
    return Array.from({length:7},(_,i)=>{const dd=new Date(dt);dd.setDate(dt.getDate()-dow+i);return `${dd.getFullYear()}-${String(dd.getMonth()+1).padStart(2,"0")}-${String(dd.getDate()).padStart(2,"0")}`;});
  };

  const navigate = (dir) => {
    const d=new Date(selDate);
    if(view==="month") d.setMonth(m+dir);
    else if(view==="week") d.setDate(d.getDate()+dir*7);
    else d.setDate(d.getDate()+dir);
    setSelDate(d);
  };

  const firstDOW=(new Date(y,m,1).getDay()+6)%7;
  const cells=[...Array(firstDOW).fill(null),...Array.from({length:new Date(y,m+1,0).getDate()},(_,i)=>i+1)];
  const wDates=weekOf(selDate);
  const mOrd=forMonth(y,m), wOrd=wDates.flatMap(d=>forDate(d)), dOrd=forDate(selStr);
  const mTotal=mOrd.reduce((s,o)=>s+o.items.reduce((a,i)=>a+i.price*i.qty,0),0);
  const wTotal=wOrd.reduce((s,o)=>s+o.items.reduce((a,i)=>a+i.price*i.qty,0),0);
  const dTotal=dOrd.reduce((s,o)=>s+o.items.reduce((a,i)=>a+i.price*i.qty,0),0);

  const navLabel=view==="month"?`${MONTHS[m]} ${y}`:view==="week"?`${fmtDate(wDates[0])} – ${fmtDate(wDates[6])}`:fmtDate(selStr);
  const summary=view==="month"?{total:mTotal,count:mOrd.length}:view==="week"?{total:wTotal,count:wOrd.length}:{total:dTotal,count:dOrd.length};
  const disp=view==="day"?dOrd:view==="week"?wOrd:mOrd;

  const dot=(d)=>{
    const s=`${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    const os=forDate(s); if(!os.length)return null;
    return os.some(o=>o.status==="pendiente")?"var(--p400)":"var(--v400)";
  };

  return (
    <div>
      <div className="hero" style={{background:"linear-gradient(135deg,#f9a8d4,#a78bfa)"}}>
        <h1 style={{fontFamily:"'Playfair Display',serif",color:"white",fontSize:28,position:"relative"}}>📅 Calendario</h1>
        <p style={{color:"rgba(255,255,255,.8)",fontSize:13,marginTop:3,position:"relative"}}>Totales sin pedidos cancelados</p>
      </div>
      <div style={{padding:"0 14px",paddingBottom:100}}>
        <div style={{display:"flex",gap:7,marginBottom:16}}>
          {[["month","📅 Mes"],["week","📆 Semana"],["day","🗓 Día"]].map(([v,l])=>(
            <button key={v} className={`chip ${view===v?"on":""}`} style={{flex:1,textAlign:"center"}} onClick={()=>setView(v)}>{l}</button>
          ))}
        </div>
        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:14}}>
          <button className="btn" style={{width:38,height:38,borderRadius:"50%",border:"2px solid var(--p200)",background:"white",color:"var(--p600)",fontSize:16,flexShrink:0}} onClick={()=>navigate(-1)}>←</button>
          <p style={{flex:1,textAlign:"center",fontFamily:"'Playfair Display',serif",fontWeight:700,fontSize:15,color:"var(--td)"}}>{navLabel}</p>
          <button className="btn" style={{width:38,height:38,borderRadius:"50%",border:"2px solid var(--p200)",background:"white",color:"var(--p600)",fontSize:16,flexShrink:0}} onClick={()=>navigate(1)}>→</button>
        </div>

        <div className="sumbox fu">
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <div>
              <p style={{fontSize:12,color:"var(--ts)"}}>Total {view==="month"?"del mes":view==="week"?"de la semana":"del día"}</p>
              <p style={{fontFamily:"'Playfair Display',serif",fontSize:28,fontWeight:900,color:"var(--p600)",marginTop:2}}>{fmt(summary.total)}</p>
            </div>
            <div style={{textAlign:"right"}}>
              <p style={{fontSize:14,fontWeight:700,color:"var(--tm)"}}>{summary.count}</p>
              <p style={{fontSize:12,color:"var(--ts)"}}>pedidos</p>
              {summary.count>0&&<p style={{fontSize:11,color:"var(--ts)",marginTop:3}}>Prom: {fmt(summary.total/summary.count)}</p>}
            </div>
          </div>
        </div>

        {view==="month" && (
          <div className="card" style={{padding:14,marginBottom:16}}>
            <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:1,marginBottom:6}}>
              {DS.map(d=><p key={d} style={{textAlign:"center",fontSize:11,fontWeight:700,color:"var(--ts)",padding:"4px 0"}}>{d}</p>)}
            </div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:3}}>
              {cells.map((d,i)=>{
                if(!d)return<div key={i}/>;
                const ds=`${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
                const dc=dot(d),isT=ds===today(),isS=ds===selStr;
                return(
                  <div key={i} className={`cal-day ${isT&&!isS?"today":""} ${isS?"sel":""}`} onClick={()=>{setSelDate(new Date(ds+"T12:00:00"));setView("day");}}>
                    <span style={{fontSize:13,fontWeight:isS||isT?700:400,color:isS?"white":isT?"var(--p600)":"var(--td)"}}>{d}</span>
                    {dc&&<div style={{width:5,height:5,borderRadius:"50%",background:isS?"white":dc}}/>}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {view==="week" && (
          <div className="card" style={{padding:12,marginBottom:16}}>
            <div style={{display:"flex",gap:4}}>
              {wDates.map((d,i)=>{
                const os=forDate(d),isS=d===selStr,isT=d===today(),dn=new Date(d+"T12:00:00").getDate();
                return(
                  <div key={d} onClick={()=>{setSelDate(new Date(d+"T12:00:00"));setView("day");}}
                    style={{flex:1,textAlign:"center",padding:"10px 4px",borderRadius:12,cursor:"pointer",background:isS?"var(--p500)":isT?"var(--p100)":os.length?"var(--p50)":"white",border:`2px solid ${isS?"var(--p500)":isT?"var(--p400)":"var(--p200)"}`,transition:"all .15s"}}>
                    <p style={{fontSize:10,color:isS?"white":"var(--ts)",marginBottom:3}}>{DS[i]}</p>
                    <p style={{fontSize:14,fontWeight:700,color:isS?"white":"var(--td)"}}>{dn}</p>
                    {os.length>0&&<div style={{width:6,height:6,borderRadius:"50%",background:isS?"white":"var(--p500)",margin:"4px auto 0"}}/>}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {disp.length===0
          ?<EmptyState emoji="📭" title="Sin pedidos" sub="No hay pedidos en este período"/>
          :(<><h3 style={{fontFamily:"'Playfair Display',serif",color:"var(--td)",marginBottom:12,fontSize:17}}>Pedidos del período</h3>
              {disp.sort((a,b)=>b.date.localeCompare(a.date)||b.time.localeCompare(a.time)).map((o,i)=><OrderCard key={o.id} order={o} delay={i*40}/>)}
            </>)
        }
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   INSTALL BANNER
═══════════════════════════════════════════════════════════════════════════ */
function InstallBanner() {
  const [prompt,setPrompt]=useState(null);
  const [show,setShow]=useState(false);
  useEffect(()=>{
    const h=(e)=>{e.preventDefault();setPrompt(e);setShow(true);};
    window.addEventListener("beforeinstallprompt",h);
    return()=>window.removeEventListener("beforeinstallprompt",h);
  },[]);
  if(!show)return null;
  return(
    <div className="install-banner">
  
    <img 
    src={process.env.PUBLIC_URL + "/icons/carga.png"} 
    alt="Bomboné"
    style={{ width: 22, height: 22, objectFit: "contain" }}
    />

    <span>¡Instala Bomboné!</span>

    <button
    onClick={async () => {
      prompt.prompt();
      await prompt.userChoice;
      setShow(false);
      }}
     >
      Instalar
    </button>

    <button className="ix btn" onClick={() => setShow(false)}>
    ✕
    </button>

   </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   APP ROOT
═══════════════════════════════════════════════════════════════════════════ */
const TABS=[
  {id:"home",    icon:"🏠",label:"Inicio"},
  {id:"orders",  icon:"📦",label:"Pedidos"},
  {id:"clients", icon:"👥",label:"Clientes"},
  {id:"new",     icon:"✨",label:"Nuevo"},
  {id:"calendar",icon:"📅",label:"Calendario"},
];

export default function App() {
  const [tab,      setTab]      = useState("home");
  const [orders,   setOrders]   = useState([]);
  const [products, setProducts] = useState([]);
  const [toasts,   setToasts]   = useState([]);
  const timers = useRef({});

  useEffect(()=>{
    setOrders(loadOrders());
    setProducts(loadProducts());
    if("Notification" in window && Notification.permission==="default") {
      setTimeout(()=>requestNotifPermission(),3000);
    }
  },[]);

  const addToast = useCallback((t)=>{
    const id=Date.now();
    setToasts(prev=>[...prev,{...t,id}]);
    timers.current[id]=setTimeout(()=>setToasts(prev=>prev.filter(x=>x.id!==id)),3500);
  },[]);

  const handleSave = useCallback((order)=>{
    setOrders(prev=>{const next=[order,...prev];saveOrders(next);return next;});
  },[]);

  const handleUpdate = useCallback((id,fields)=>{
    setOrders(prev=>{const next=prev.map(o=>o.id===id?{...o,...fields}:o);saveOrders(next);return next;});
  },[]);

  const handleSaveProduct = useCallback((prod)=>{
    setProducts(prev=>{const next=[...prev,prod];saveProducts(next);return next;});
  },[]);

  return (
    <>
      <style>{CSS}</style>
      <Toast toasts={toasts}/>
      <InstallBanner/>
      <div style={{maxWidth:430,margin:"0 auto",minHeight:"100dvh",background:"var(--bg)",position:"relative"}}>
        <div style={{overflowY:"auto",minHeight:"100dvh",paddingBottom:140}}>
          {tab==="home"     && <HomePage     orders={orders}/>}
          {tab==="orders"   && <OrdersPage   orders={orders} onUpdate={handleUpdate} addToast={addToast}/>}
          {tab==="clients"  && <ClientsPage  orders={orders}/>}
          {tab==="new"      && <NewOrderPage onSave={handleSave} products={products} onSaveProduct={handleSaveProduct} addToast={addToast}/>}
          {tab==="calendar" && <CalendarPage orders={orders}/>}
        </div>
        <nav className="tabbar">
          {TABS.map(t=>(
            <button key={t.id} className={`tab ${tab===t.id?"on":""}`} onClick={()=>setTab(t.id)}>
              <div className="tab-icon">{t.icon}</div>
              {t.label}
            </button>
          ))}
        </nav>
      </div>
    </>
  );
}
