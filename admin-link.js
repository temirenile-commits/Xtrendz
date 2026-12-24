/* The admin dashboard lives at /admin. The app's Admin button goes there. Keep last. */
(()=>{
const isAdmin=k=>/^(Admin\w*|UserManagement|ContentModeration|CreatorAndPaymentAdministration|PlatformConfiguration)$/.test(k);
/* drop the old in-app admin screens */
Object.keys(S).filter(isAdmin).forEach(k=>delete S[k]);
const sec=SEC.find(s=>s.adm);if(sec)sec.t=[['AdminDashboard','Dashboard']];
const open=window.openS;
window.openS=function(k,...rest){if(isAdmin(k))return location.assign('/admin');return open.call(this,k,...rest)};
})();
