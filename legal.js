/* Settings > Legal: Usage Policy, Consumer Terms, Privacy Policy, Licenses. Also used by the Terms and Privacy links on sign-up. */
(()=>{
const UPDATED='1 January 2027',DEV='lonewolfdevman';
const HELP='Questions go to Team Xtrendz through Settings, then Help and support.';
const DOCS={
UsagePolicy:['Usage Policy',[
 ['What this covers','These rules apply to everything you do on Xtrendz: posts, reels, stories, chats, groups, live streams, music, the marketplace and your profile.'],
 ['Do not post or share',['Sexual content involving anyone under 18, or anything that endangers a child.','Threats, harassment, bullying or hate against a person or group.','Private information or intimate pictures of someone without their permission.','Violent or terrorist content, or encouragement of self-harm.','Work you do not own or have permission to use.','Illegal goods or services.']],
 ['Do not',['Pretend to be another person, business or official.','Scam people, run fake giveaways or ask for someone\u2019s password or wallet PIN.','Use bots, fake accounts or fake engagement to gain reach, verification or money.','Spam, spread malware, or try to get into accounts or systems that are not yours.']],
 ['Anonymous posting','Anonymous messages still have to follow these rules. They can be reviewed when they are reported.'],
 ['What happens if you break the rules','Content can be removed, features limited, earnings held or the account suspended or closed. You can appeal in Settings, then Report or appeal.']]],
ConsumerTerms:['Consumer Terms',[
 ['Agreement','By creating or using an Xtrendz account you accept these terms, the Usage Policy and the Privacy Policy.'],
 ['Your account','Give correct details, keep your password and wallet PIN secret, and tell us if someone else gets into your account. You are responsible for what is done with it.'],
 ['Age','You must be at least 13. If you are under 18, use Xtrendz with a parent or guardian\u2019s permission, especially for anything involving money.'],
 ['Your content','What you post stays yours. You give Xtrendz permission to store, copy, resize and show it so the app can work. You confirm you have the right to share it.'],
 ['Wallet and payments','Payments are made from your Xtrendz wallet with your PIN. Check the amount and the person before you confirm. Report a wrong transfer quickly; a report does not guarantee a reversal.'],
 ['Passes, creators and selling','Premium and seller passes last for the time shown and do not renew by themselves. Creator and marketplace sales may carry a platform commission. Sellers are responsible for what they sell.'],
 ['The service','Features can change, stop or be unavailable at times. We can limit or close accounts that break these terms. Nothing here removes rights the law gives you as a consumer.'],
 ['Changes','When these terms change, the date at the top changes too.']]],
PrivacyPolicy:['Privacy Policy',[
 ['What we collect',['Account details: name, username, email and, if you add it, phone number.','What you create: posts, messages, media, profile, listings and reports.','How you use the app: likes, follows, viewing time, searches and device notification token.','Wallet records: balances and transactions.','If you choose to sync contacts: the numbers you share, kept only in scrambled form.']],
 ['Why we use it','To run your account, deliver messages and calls, choose what appears in your feed, suggest people you know, handle payments, keep people safe and fix problems.'],
 ['Who sees it','Other people see what your privacy settings allow. Messages are not end-to-end encrypted, so they can be accessed on our systems, for example to look into a report or a legal request.'],
 ['Services we rely on','Hosting and database (Supabase, Vercel), media storage (Backblaze), calls and live video (Agora), notifications (Google Firebase), music (Spotify) and adverts (Google). They handle data as needed to provide their part.'],
 ['We do not sell your data','We do not sell your personal information.'],
 ['Your choices',['Make your account private, block people and change notifications in Settings.','Remove synced contacts or your phone number in Find friends.','Camera, microphone and contacts are used only if you allow them on your device.','Ask Team Xtrendz for a copy of your data or to delete your account.']],
 ['Keeping data','We keep it while your account is open. Some records, such as payments and safety reports, may be kept longer where the law or fraud prevention requires it.']]],
Licenses:['Licenses',[
 ['Xtrendz','Designed and developed by '+DEV+'. The Xtrendz name, logo and app design belong to their owner.'],
 ['Open-source software',['Capacitor (MIT)','Capacitor Community Contacts (MIT)','Capgo Capacitor Updater (MPL-2.0)','Mediabunny (MPL-2.0)','QR Code Generator by Kazuhiko Arase (MIT)']],
 ['Third-party services','Agora, Spotify, Google and Supabase are used under their own terms. Their names and marks belong to them.']]]
};
const P=t=>"<p style='margin:6px 0 0;line-height:1.55'>"+esc(t)+'</p>';
const body=k=>DOCS[k][1].map(([h,b])=>"<div class='glass card'><b>"+esc(h)+'</b>'+(Array.isArray(b)?"<ul style='margin:6px 0 0;padding-left:18px;line-height:1.55'>"+b.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':P(b))+'</div>').join('');
const page=k=>"<h3 style='text-align:center;margin-bottom:2px'>"+DOCS[k][0]+"</h3><small style='display:block;text-align:center;color:var(--mut);margin-bottom:10px'>Last updated "+UPDATED+'</small>'+body(k)+"<small style='display:block;color:var(--mut);margin:10px 4px'>"+HELP+'</small>';
Object.keys(DOCS).forEach(k=>S[k]=()=>page(k));
/* the sign-up screen's Terms and Privacy links showed placeholder text */
const LINKS={terms:'ConsumerTerms',privacy:'PrivacyPolicy'};
const auth0=window.auth;
window.auth=function(s){
  const out=auth0.apply(this,arguments),k=LINKS[s],root=$('auth');
  if(k&&root){
    const h=[...root.querySelectorAll('h1,h2,h3')].find(h=>/Terms|Privacy/.test(h.textContent)),p=h&&h.nextElementSibling;
    if(p&&p.tagName==='P'){
      const d=document.createElement('div');d.style.cssText='max-height:55vh;overflow:auto;text-align:left;font-size:13px';
      d.innerHTML=body(k)+(k==='ConsumerTerms'?body('UsagePolicy'):'');h.textContent=DOCS[k][0];p.replaceWith(d);
    }
  }
  return out;
};
})();
