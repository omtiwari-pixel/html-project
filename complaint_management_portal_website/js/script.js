const USERS_KEY="resolveit_users";
const COMPLAINTS_KEY="resolveit_cases";
const DEPTS_KEY="resolveit_depts";
const SESSION_KEY="resolveit_session";
const DEFAULT_DEPTS=["Academic Affairs","Hostel Administration","Infrastructure","Transport","Finance Office","IT Support"];
let users=JSON.parse(localStorage.getItem(USERS_KEY)||"[]");
let complaints=JSON.parse(localStorage.getItem(COMPLAINTS_KEY)||"[]");
let departments=JSON.parse(localStorage.getItem(DEPTS_KEY)||"null")||[...DEFAULT_DEPTS];
let session=JSON.parse(localStorage.getItem(SESSION_KEY)||"null");
let notifications=[];

const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const currentUser=()=>users.find(u=>u.email===session?.email);
const isAdmin=()=>currentUser()?.role==="admin";
const ownedCases=()=>isAdmin()?complaints:complaints.filter(c=>c.email===session?.email);
function persist(){localStorage.setItem(USERS_KEY,JSON.stringify(users));localStorage.setItem(COMPLAINTS_KEY,JSON.stringify(complaints));localStorage.setItem(DEPTS_KEY,JSON.stringify(departments));}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2600);}
function statusClass(s){return s.toLowerCase().replace(" ","-");}
function showAuth(tab="login"){$("authScreen").classList.remove("hidden");$("app").classList.add("hidden");switchAuth(tab);}
function switchAuth(tab){document.querySelectorAll(".auth-tab").forEach(b=>b.classList.toggle("active",b.dataset.authTab===tab));$("loginPanel").classList.toggle("hidden",tab!=="login");$("registerPanel").classList.toggle("hidden",tab!=="register");}
function enterApp(){
  const u=currentUser();if(!u){showAuth();return;}
  $("authScreen").classList.add("hidden");$("app").classList.remove("hidden");
  $("sideName").textContent=u.name;$("topName").textContent=u.name;
  $("sideRole").textContent=u.role==="admin"?"Administrator":"Portal user";
  $("topRole").textContent=u.role==="admin"?"Administrator":"Portal user";
  $("sideAvatar").textContent=u.name.charAt(0).toUpperCase();$("topAvatar").textContent=u.name.charAt(0).toUpperCase();
  $("welcomeTitle").textContent="Welcome, "+u.name.split(" ")[0];
  $("adminNav").classList.toggle("hidden",!isAdmin());
  $("recentHeading").textContent=isAdmin()?"Recent complaints":"Your recent complaints";
  $("complaintName").value=u.name;$("complaintEmail").value=u.email;
  renderAll();go("dashboard");
}
function go(page){
  if(["manage","departments","reports"].includes(page)&&!isAdmin()){toast("This section is available to administrators.");return;}
  document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));
  $(page+"Page").classList.add("active");
  document.querySelectorAll(".nav-link[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
  $("pageTitle").textContent=({dashboard:"Dashboard",newComplaint:"Submit Complaint",complaints:"My Complaints",manage:"Manage All Cases",departments:"Departments",reports:"Reports"})[page];
  if(page==="complaints")renderUserCases();if(page==="manage")renderAdminCases();if(page==="departments")renderDepartments();if(page==="reports")renderReports();
}
function updateDepartmentSelects(){
  const opts=departments.map(d=>`<option>${esc(d)}</option>`).join("");
  $("department").innerHTML='<option value="">Select department</option>'+opts;
  $("adminDepartment").innerHTML='<option value="">All departments</option>'+opts;
}
function renderDashboard(){
  const list=ownedCases(),count=s=>list.filter(c=>c.status===s).length;
  $("totalCount").textContent=list.length;$("pendingCount").textContent=count("Pending");$("progressCount").textContent=count("In Progress");$("resolvedCount").textContent=count("Resolved");
  const recent=list.slice().sort((a,b)=>b.createdAt-a.createdAt).slice(0,5);
  $("recentTable").innerHTML=recent.map(c=>`<tr><td><strong>${esc(c.title)}</strong><small>${esc(c.id)}</small></td><td>${esc(c.date)}</td><td><span class="priority ${esc(c.priority)}">${esc(c.priority)}</span></td><td><span class="status ${statusClass(c.status)}">${esc(c.status)}</span></td><td><button class="small-btn" data-detail="${esc(c.id)}">View</button></td></tr>`).join("");
  $("emptyRecent").classList.toggle("hidden",recent.length>0);
  document.querySelectorAll("[data-detail]").forEach(b=>b.addEventListener("click",()=>showDetails(b.dataset.detail)));
}
function caseCard(c,admin){
  const resolution = c.resolutionNote ? `<div class="resolution-note"><b>Admin update:</b> ${esc(c.resolutionNote)}</div>` : "";
  return `<article class="case-card"><div><h3>${esc(c.title)}</h3><div class="case-meta">${esc(c.id)} · ${esc(c.date)} · ${admin?"Submitted by "+esc(c.name):"Submitted by you"}<br>${esc(c.department)} · Assigned to ${esc(c.assigned||"Not assigned")}</div><p class="case-desc">${esc(c.description)}</p><span class="status ${statusClass(c.status)}">${esc(c.status)}</span> &nbsp; <span class="priority ${esc(c.priority)}">${esc(c.priority)} priority</span>${c.files.length?` &nbsp; <span class="case-meta">📎 ${c.files.length} attachment(s)</span>`:""}${resolution}</div><div class="case-tools"><button class="small-btn" data-detail="${esc(c.id)}">View details</button>${admin?`<label class="admin-only-label">DEPARTMENT</label><select data-assign="${esc(c.id)}" aria-label="Assign department">${departments.map(d=>`<option ${c.department===d?"selected":""}>${esc(d)}</option>`).join("")}</select><label class="admin-only-label">ASSIGNED STAFF / TEAM</label><input class="staff-input" data-staff="${esc(c.id)}" value="${esc(c.assigned||"")}" placeholder="Staff / team name"><label class="admin-only-label">CASE STATUS</label><select data-status="${esc(c.id)}" aria-label="Update status">${["Pending","In Progress","Resolved","Rejected"].map(s=>`<option ${c.status===s?"selected":""}>${s}</option>`).join("")}</select><button class="small-btn resolve-btn" data-note="${esc(c.id)}">Add admin note</button>`:""}</div></article>`;
}
function wireCaseButtons(){
  document.querySelectorAll("[data-detail]").forEach(b=>b.addEventListener("click",()=>showDetails(b.dataset.detail)));
  document.querySelectorAll("[data-status]").forEach(el=>el.addEventListener("change",()=>{const c=complaints.find(x=>x.id===el.dataset.status);c.status=el.value;c.updates.push("Status updated to "+el.value);notifications.unshift(`${c.id}: status changed to ${el.value}`);persist();renderAll();toast("Complaint status updated.");}));
  document.querySelectorAll("[data-assign]").forEach(el=>el.addEventListener("change",()=>{const c=complaints.find(x=>x.id===el.dataset.assign);c.department=el.value;if(!c.assigned||c.assigned==="Not assigned")c.assigned=el.value+" Team";c.updates.push("Department changed to "+c.department);notifications.unshift(`${c.id} assigned to ${c.department}`);persist();renderAll();toast("Department updated.");}));
  document.querySelectorAll("[data-staff]").forEach(el=>el.addEventListener("change",()=>{const c=complaints.find(x=>x.id===el.dataset.staff);c.assigned=el.value.trim()||"Not assigned";c.updates.push("Assigned staff/team: "+c.assigned);persist();renderAll();toast("Staff assignment saved.");}));
  document.querySelectorAll("[data-note]").forEach(el=>el.addEventListener("click",()=>{const c=complaints.find(x=>x.id===el.dataset.note);const note=prompt("Enter an update or resolution note for this complaint:",c.resolutionNote||"");if(note===null)return;c.resolutionNote=note.trim();c.updates.push("Administrator note added");persist();renderAll();toast("Administrator note saved.");}));
}
function renderUserCases(){
  const q=$("userSearch").value.toLowerCase(),s=$("userStatus").value;
  const list=ownedCases().filter(c=>(!q||(c.id+" "+c.title).toLowerCase().includes(q))&&(!s||c.status===s));
  $("userComplaintList").innerHTML=list.length?list.map(c=>caseCard(c,false)).join(""):'<div class="empty">No complaints found. Submit a complaint to see it here.</div>';wireCaseButtons();
}
function renderAdminCases(){
  const q=$("adminSearch").value.toLowerCase(),s=$("adminStatus").value,d=$("adminDepartment").value,p=$("adminPriority").value;
  const list=complaints.filter(c=>(!q||(c.id+" "+c.title+" "+c.name).toLowerCase().includes(q))&&(!s||c.status===s)&&(!d||c.department===d)&&(!p||c.priority===p));
  $("adminComplaintList").innerHTML=list.length?list.map(c=>caseCard(c,true)).join(""):'<div class="empty">No complaints found. New user submissions will appear here.</div>';wireCaseButtons();
}
function showDetails(id){
  const c=complaints.find(x=>x.id===id);if(!c)return;
  if(!isAdmin()&&c.email!==session.email){toast("You cannot view this complaint.");return;}
  $("modalTitle").textContent=c.title;
  $("modalContent").innerHTML=`<div class="detail-grid"><div class="detail-item"><small>TRACKING ID</small><b>${esc(c.id)}</b></div><div class="detail-item"><small>STATUS</small><b>${esc(c.status)}</b></div><div class="detail-item"><small>COMPLAINANT</small><b>${esc(c.name)}</b></div><div class="detail-item"><small>EMAIL</small><b>${esc(c.email)}</b></div><div class="detail-item"><small>DEPARTMENT</small><b>${esc(c.department)}</b></div><div class="detail-item"><small>PRIORITY</small><b>${esc(c.priority)}</b></div><div class="detail-item"><small>ASSIGNED TO</small><b>${esc(c.assigned||"Not assigned")}</b></div><div class="detail-item"><small>ATTACHMENTS</small><b>${c.files.length?c.files.map(esc).join(", "):"None"}</b></div></div><p class="detail-text">${esc(c.description)}</p>${c.resolutionNote?`<div class="resolution-note"><b>Administrator update:</b> ${esc(c.resolutionNote)}</div>`:""}<h3>Activity history</h3><p class="case-meta">${c.updates.map((x,i)=>(i+1)+". "+esc(x)).join("<br>")}</p>`;
  $("detailModal").classList.add("open");
}
function renderDepartments(){
  $("departmentList").innerHTML=departments.map((d,i)=>`<article class="dept-card"><div class="dept-symbol">▥</div><h3>${esc(d)}</h3><p>${complaints.filter(c=>c.department===d).length} complaint(s) assigned</p><button class="small-btn" data-remove="${i}">Remove department</button></article>`).join("");
  document.querySelectorAll("[data-remove]").forEach(b=>b.addEventListener("click",()=>{const i=Number(b.dataset.remove),name=departments[i];if(complaints.some(c=>c.department===name)){toast("Move complaints to another department before removing this one.");return;}if(!confirm("Remove "+name+"?"))return;departments.splice(i,1);persist();renderAll();toast("Department removed.");}));
}
function renderReports(){
  const total=complaints.length,resolved=complaints.filter(c=>c.status==="Resolved").length;
  $("resolutionRate").textContent=(total?Math.round(resolved/total*100):0)+"%";
  $("urgentCount").textContent=complaints.filter(c=>c.priority==="Urgent").length;
  $("openCount").textContent=complaints.filter(c=>["Pending","In Progress"].includes(c.status)).length;
  $("reportBars").innerHTML=departments.map(d=>{const n=complaints.filter(c=>c.department===d).length;return `<div><div class="bar-label"><span>${esc(d)}</span><b>${n}</b></div><div class="bar-track"><div class="bar-fill" style="width:${total?n/total*100:0}%"></div></div></div>`;}).join("");
}
function renderAll(){updateDepartmentSelects();renderDashboard();renderUserCases();if(isAdmin()){renderAdminCases();renderDepartments();renderReports();}}
document.querySelectorAll("[data-auth-tab]").forEach(b=>b.addEventListener("click",()=>switchAuth(b.dataset.authTab)));
$("registerRole").addEventListener("change",()=>{$("adminCodeWrap").classList.toggle("hidden",$("registerRole").value!=="admin");$("adminCode").required=$("registerRole").value==="admin";});
$("registerForm").addEventListener("submit",e=>{
  e.preventDefault();const name=$("registerName").value.trim(),email=$("registerEmail").value.trim().toLowerCase(),password=$("registerPassword").value,role=$("registerRole").value;
  if(users.some(u=>u.email===email)){toast("An account with this email already exists.");return;}
  if(role==="admin"&&$("adminCode").value!=="ADMIN2026"){toast("Incorrect administrator setup code.");return;}
  users.push({name,email,password,role});localStorage.setItem(USERS_KEY,JSON.stringify(users));session={email};localStorage.setItem(SESSION_KEY,JSON.stringify(session));e.target.reset();$("adminCodeWrap").classList.add("hidden");$("adminCode").required=false;enterApp();toast(role==="admin"?"Administrator portal account created.":"Account created successfully.");
});
$("loginForm").addEventListener("submit",e=>{
  e.preventDefault();const email=$("loginEmail").value.trim().toLowerCase(),password=$("loginPassword").value,u=users.find(x=>x.email===email&&x.password===password);
  if(!u){toast("Incorrect email or password. Create an account if you are new.");return;}
  session={email};localStorage.setItem(SESSION_KEY,JSON.stringify(session));e.target.reset();enterApp();toast("Login successful.");
});
$("logoutBtn").addEventListener("click",()=>{localStorage.removeItem(SESSION_KEY);session=null;showAuth();toast("You have logged out.");});
document.querySelectorAll(".nav-link[data-page]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.page)));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.go)));
$("complaintForm").addEventListener("submit",e=>{
  e.preventDefault();const u=currentUser(),files=[...$("attachments").files].map(f=>f.name);
  const c={id:"CMP-"+Date.now().toString().slice(-7),name:u.name,email:u.email,title:$("complaintTitle").value.trim(),category:$("category").value,department:$("department").value,priority:$("priority").value,description:$("description").value.trim(),files,status:"Pending",assigned:"Not assigned",date:new Date().toLocaleDateString(),createdAt:Date.now(),updates:["Complaint submitted by "+u.name]};
  complaints.unshift(c);persist();e.target.reset();$("complaintName").value=u.name;$("complaintEmail").value=u.email;renderAll();go("complaints");toast("Complaint submitted. Your tracking ID is "+c.id);
});
$("departmentForm").addEventListener("submit",e=>{e.preventDefault();const n=$("newDepartment").value.trim();if(departments.some(d=>d.toLowerCase()===n.toLowerCase())){toast("That department already exists.");return;}departments.push(n);$("newDepartment").value="";persist();renderAll();toast("Department added.");});
["userSearch","userStatus"].forEach(id=>$(id).addEventListener(id==="userSearch"?"input":"change",renderUserCases));
["adminSearch","adminStatus","adminDepartment","adminPriority"].forEach(id=>$(id).addEventListener(id==="adminSearch"?"input":"change",renderAdminCases));
$("closeModal").addEventListener("click",()=>$("detailModal").classList.remove("open"));
$("detailModal").addEventListener("click",e=>{if(e.target.id==="detailModal")$("detailModal").classList.remove("open");});
$("notificationBtn").addEventListener("click",()=>alert(notifications.length?notifications.slice(0,8).join("\n\n"):"No new notifications in this session."));
$("exportBtn").addEventListener("click",()=>{const rows=[["ID","Title","Name","Email","Category","Department","Priority","Status","Assigned To","Date"],...complaints.map(c=>[c.id,c.title,c.name,c.email,c.category,c.department,c.priority,c.status,c.assigned,c.date])];const csv=rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\n");const url=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));const a=document.createElement("a");a.href=url;a.download="complaint-report.csv";a.click();URL.revokeObjectURL(url);});
if(session&&currentUser())enterApp();else showAuth();
