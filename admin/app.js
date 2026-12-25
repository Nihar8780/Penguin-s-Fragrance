const $ = s => document.querySelector(s);
const cfg = window.IDA_CONFIG;
const db = cfg.url && cfg.anonKey ? supabase.createClient(cfg.url, cfg.anonKey) : null;
const SERVICES = ["AI Advertisement & Reels","Creative & Graphic Design","Website Development","AI Automation & Workflows","AI Agent Development","App Development","Other"];
// field: [name, type, options or referenced module]; "?" after type = optional
const M = {
  clients:{group:"ERP",fields:[["name","text"],["phone","tel?"],["email","email?"],["company","text?"]]},
  leads:{group:"ERP",fields:[["name","text"],["phone","tel"],["email","email?"],["service","select",SERVICES],["status","select",["New","Contacted","Quoted","Won","Lost"]],["notes","area?"]]},
  projects:{group:"ERP",fields:[["name","text"],["client_id","ref","clients"],["service","select",SERVICES],["amount","number"],["deadline","date?"],["status","select",["Planned","In progress","Review","Delivered"]]]},
  invoices:{group:"ERP",fields:[["number","text"],["project_id","ref","projects"],["amount","number"],["date","date"],["status","select",["Unpaid","Paid"]]]},
  expenses:{group:"ERP",fields:[["title","text"],["category","select",["Software","Marketing","Office","Travel","Other"]],["amount","number"],["date","date"]]},
  employees:{group:"HRMS",fields:[["name","text"],["role","text"],["email","email?"],["phone","tel?"],["joined","date"],["salary","number"],["status","select",["Active","Inactive"]]]},
  attendance:{group:"HRMS",fields:[["employee_id","ref","employees"],["date","date"],["status","select",["Present","Half day","Absent","Leave"]]]},
  leaves:{group:"HRMS",fields:[["employee_id","ref","employees"],["from_date","date"],["to_date","date"],["reason","area"],["status","select",["Pending","Approved","Rejected"]]]},
  payroll:{group:"HRMS",fields:[["employee_id","ref","employees"],["month","month"],["basic","number"],["allowances","number"],["deductions","number"],["status","select",["Pending","Paid"]]]}
};
let data = {}, page = "dashboard";
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const money = n => "₹" + Number(n || 0).toLocaleString("en-IN");
const label = k => k.replace(/_id$/,"").replace(/_/g," ");
const nameOf = (mod,id) => { const r = data[mod].find(x => x.id === id); return r ? r.name : "—"; };
const today = () => new Date().toLocaleDateString("en-CA");
const net = r => +r.basic + +r.allowances - +r.deductions;
const notice = t => { $("#notice").textContent = t; $("#notice").hidden = !t; };

async function load() {
  for (const m in M) {
    if (db) {
      const { data: rows, error } = await db.from("adm_" + m).select("*").order("created_at",{ascending:false});
      if (error) notice(`${m}: ${error.message}`);
      data[m] = rows || [];
    } else {
      try { data[m] = JSON.parse(localStorage.getItem("adm_" + m)) || []; } catch { data[m] = []; }
    }
  }
}
async function change(m, row, remove) {
  if (db) {
    const t = db.from("adm_" + m);
    const { error } = remove ? await t.delete().eq("id", row.id) : row.id ? await t.update(row).eq("id", row.id) : await t.insert(row);
    if (error) return error.message;
  } else {
    const i = data[m].findIndex(x => x.id === row.id);
    if (remove) data[m].splice(i,1);
    else if (i > -1) data[m][i] = row;
    else data[m].unshift({ ...row, id: crypto.randomUUID() });
    try { localStorage.setItem("adm_" + m, JSON.stringify(data[m])); } catch {}
  }
  await load(); render();
}
const cell = (r,[k,type,ref]) => esc(type === "ref" ? nameOf(ref, r[k]) : ["amount","salary","basic","allowances","deductions"].includes(k) ? money(r[k]) : r[k]);
function table(m, rows, edit) {
  if (!rows.length) return `<p>No ${m} to show. Use “Add new” on the ${m} page.</p>`;
  const f = M[m].fields, pay = m === "payroll";
  return `<div class="wrap"><table><tr>${f.map(x=>`<th>${label(x[0])}</th>`).join("")}${pay?"<th>net pay</th>":""}${edit?"<th></th>":""}</tr>` +
    rows.map(r => `<tr>${f.map(x=>`<td>${cell(r,x)}</td>`).join("")}${pay?`<td>${money(net(r))}</td>`:""}${edit?`<td><button data-edit="${r.id}">Edit</button><button data-del="${r.id}">Delete</button></td>`:""}</tr>`).join("") + "</table></div>";
}
function dashboard() {
  const sum = a => a.reduce((t,r) => t + +r.amount, 0);
  const paid = sum(data.invoices.filter(r => r.status === "Paid"));
  const salaries = data.payroll.filter(r => r.status === "Paid").reduce((t,r) => t + net(r), 0);
  const stats = [["Payments received",money(paid)],["Payments due",money(sum(data.invoices.filter(r=>r.status==="Unpaid")))],
    ["Expenses incl. salaries",money(sum(data.expenses)+salaries)],["Net profit",money(paid-sum(data.expenses)-salaries)],
    ["Open projects",data.projects.filter(r=>r.status!=="Delivered").length],["New leads",data.leads.filter(r=>r.status==="New").length],
    ["Present today",data.attendance.filter(r=>r.date===today()&&r.status==="Present").length+" / "+data.employees.filter(r=>r.status==="Active").length],
    ["Leave requests pending",data.leaves.filter(r=>r.status==="Pending").length]];
  return `<div class="stats">${stats.map(([k,v])=>`<div><b>${v}</b><span>${k}</span></div>`).join("")}</div>
    <h2>Upcoming project deadlines</h2>${table("projects", data.projects.filter(r=>r.status!=="Delivered"&&r.deadline).sort((a,b)=>a.deadline.localeCompare(b.deadline)).slice(0,5))}
    <h2>Latest leads</h2>${table("leads", data.leads.slice(0,5))}`;
}
function render(q = "") {
  page = location.hash.slice(1); if (!M[page]) page = "dashboard";
  let group = "";
  $("#nav").innerHTML = `<a href="#dashboard" class="${page==="dashboard"?"on":""}">Dashboard</a>` + Object.entries(M).map(([k,m]) => {
    const head = m.group !== group ? `<small>${group = m.group}</small>` : "";
    return `${head}<a href="#${k}" class="${page===k?"on":""}">${k[0].toUpperCase()+k.slice(1)}</a>`; }).join("");
  $("#title").textContent = page[0].toUpperCase() + page.slice(1);
  if (page === "dashboard") { $("#actions").innerHTML = ""; $("#view").innerHTML = dashboard(); return; }
  $("#actions").innerHTML = `<input id="search" placeholder="Search" aria-label="Search"><button id="csv">Export CSV</button><button class="primary" id="add">Add new</button>`;
  const draw = t => $("#view").innerHTML = table(page, data[page].filter(r => M[page].fields.map(x=>cell(r,x)).join(" ").toLowerCase().includes(esc(t).toLowerCase())), true);
  draw(q);
  $("#search").oninput = e => draw(e.target.value);
  $("#add").onclick = () => openForm({});
  $("#csv").onclick = () => {
    const f = M[page].fields, clean = v => `"${String(v ?? "").replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')}"`;
    const lines = [f.map(x=>label(x[0])), ...data[page].map(r => f.map(([k,t,ref]) => t==="ref" ? nameOf(ref,r[k]) : r[k]))].map(l=>l.map(clean).join(","));
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff"+lines.join("\n")],{type:"text/csv"})); a.download = page + ".csv"; a.click();
  };
}
function openForm(row) {
  const m = page;
  $("#form").innerHTML = M[m].fields.map(([k,type,opt]) => {
    const req = type.endsWith("?") ? "" : "required", t = type.replace("?",""), v = row[k] ?? (t==="date" ? today() : "");
    const options = t === "ref" ? data[opt].map(x=>[x.id,x.name]) : t === "select" ? opt.map(x=>[x,x]) : null;
    const input = options ? `<select name="${k}" ${req}>${options.map(([id,n])=>`<option value="${esc(id)}" ${id===v?"selected":""}>${esc(n)}</option>`).join("")}</select>`
      : t === "area" ? `<textarea name="${k}" ${req}>${esc(v)}</textarea>`
      : `<input name="${k}" type="${t}" value="${esc(v)}" ${t==="number"?'min="0" step="0.01"':""} ${req}>`;
    return `<label>${label(k)}${input}</label>`;
  }).join("") + `<p id="formMsg" role="alert"></p><button class="primary">Save</button> <button type="button" id="cancel">Cancel</button>`;
  $("#cancel").onclick = () => $("#dlg").close();
  $("#form").onsubmit = async e => {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.target));
    for (const k in values) if (values[k] === "") values[k] = null;
    const err = await change(m, row.id ? { ...row, ...values } : values);
    if (err) $("#formMsg").textContent = "Not saved: " + err; else $("#dlg").close();
  };
  $("#dlg").showModal();
}
$("#view").onclick = async e => {
  const { edit, del } = e.target.dataset;
  if (edit) openForm(data[page].find(r => r.id === edit));
  if (del && confirm("Delete this record permanently?")) {
    const err = await change(page, data[page].find(r => r.id === del), true);
    if (err) notice("Not deleted: " + err);
  }
};
$("#menu").onclick = () => $("#side").classList.toggle("open");
window.onhashchange = () => { $("#side").classList.remove("open"); notice(db ? "" : $("#notice").textContent); render(); };
async function start() {
  if (db) {
    const { data: { session } } = await db.auth.getSession();
    if (!session) { $("#login").hidden = false; return; }
    const { data: ok } = await db.rpc("is_admin");
    if (!ok) { await db.auth.signOut(); $("#login").hidden = false; $("#loginMsg").textContent = "This account does not have admin access."; return; }
  } else { notice("Preview mode: not connected to Supabase. Records stay in this browser only, so don’t enter real data."); $("#logout").hidden = true; }
  $("#login").hidden = true; $("#app").hidden = false;
  await load(); render();
}
$("#loginForm").onsubmit = async e => {
  e.preventDefault();
  const { error } = await db.auth.signInWithPassword(Object.fromEntries(new FormData(e.target)));
  if (error) $("#loginMsg").textContent = error.message; else { e.target.reset(); start(); }
};
$("#logout").onclick = async () => { await db.auth.signOut(); location.reload(); };
start();
