import React, { useState } from 'react';
import api from '../../services/client';
import useAuthStore from '../../store/useAuthStore';

export const acceptMfaSession = result => {
  if (result.token && result.user) useAuthStore.setState({token:result.token,user:result.user,isAuthenticated:true,profileLastLoadedAt:Date.now()});
};
export default function AuthenticatorCard({restricted=false}) {
  const user=useAuthStore(state=>state.user);
  const role=String(user?.role||'').toUpperCase();
  const [flow,setFlow]=useState(null);
  const [otp,setOtp]=useState('');
  const [codes,setCodes]=useState(null);
  const [pendingSession,setPendingSession]=useState(null);
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const [recoveryTarget,setRecoveryTarget]=useState('');
  const [evidence,setEvidence]=useState('');
  const [requestId,setRequestId]=useState('');
  const run=async work=>{setBusy(true);setMessage('');try{await work();}catch(error){setMessage(error.message);}finally{setBusy(false);}};
  const act=async(action,body)=>{const result=await api.auth.mfa(action,body);if(result.recoveryCodes){setCodes(result.recoveryCodes);if(restricted)setPendingSession(result);else acceptMfaSession(result);}else acceptMfaSession(result);return result;};
  return <section className="space-y-4 rounded-2xl border p-5" aria-label="Authenticator security">
    <h2>Authenticator security</h2>
    {restricted && <p>Authenticator enrollment is required before accessing this account. Scan the QR code with Google Authenticator or a compatible app, confirm the code, and save your recovery codes.</p>}
    <p>{user?.totpEnabled?'Authenticator enabled':'Authenticator not enabled'}. Administrators and supervisors must keep it enabled.</p>
    <button disabled={busy} onClick={()=>run(async()=>{setCodes(null);setFlow(await act('enroll'));})}>{user?.totpEnabled?'Replace authenticator':'Set up authenticator'}</button>
    {flow && <div>
      <img src={flow.qrDataUrl} alt="Authenticator enrollment QR code" width="240" height="240" />
      <p>Manual setup key (keep private): <code>{flow.secret}</code></p>
      <label>Authenticator code <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,''))}/></label>
      <button disabled={busy||otp.length!==6} onClick={()=>run(async()=>{await act('confirm',{tempToken:flow.tempToken,otp});setFlow(null);setOtp('');})}>Confirm enrollment</button>
    </div>}
    {codes && <div role="alert"><p>Save these recovery codes securely. Each works once. They will not be shown again.</p><pre>{codes.join('\n')}</pre><button onClick={()=>{if(pendingSession)acceptMfaSession(pendingSession);setPendingSession(null);setCodes(null);}}>I saved my recovery codes</button></div>}
    {user?.totpEnabled && !restricted && <>
      <button disabled={busy} onClick={()=>run(async()=>{await act('recovery/regenerate');setMessage('Previous recovery codes and sessions were revoked.');})}>Regenerate recovery codes</button>
      {!['ADMIN','SUPERVISOR'].includes(role) && <button disabled={busy} onClick={()=>run(async()=>{await act('disable');setCodes(null);setMessage('MFA disabled; previous sessions revoked.');})}>Disable authenticator</button>}
    </>}
    {role==='ADMIN' && user?.totpEnabled && <details><summary>Controlled privileged recovery</summary>
      <p>Verify identity through the approved offline process. A different enrolled administrator must approve. Neither administrator may be the target.</p>
      <label>Target account ID<input value={recoveryTarget} onChange={e=>setRecoveryTarget(e.target.value)}/></label>
      <label>Verified identity evidence reference<input value={evidence} onChange={e=>setEvidence(e.target.value)}/></label>
      <button disabled={busy} onClick={()=>run(async()=>{const result=await act('recovery/request',{targetId:recoveryTarget,evidenceReference:evidence});setRequestId(result.requestId);setMessage('Recovery request recorded. Share its ID with an independent administrator.');})}>Request controlled recovery</button>
      <label>Recovery request ID<input value={requestId} onChange={e=>setRequestId(e.target.value)}/></label>
      <button disabled={busy} onClick={()=>run(async()=>{await act('recovery/approve',{requestId});setMessage('Recovery approved. Target sessions revoked; reenrollment required.');})}>Approve independently verified recovery</button>
    </details>}
    {message && <p role="status">{message}</p>}
    {restricted && <button onClick={()=>useAuthStore.getState().logout()}>Sign out</button>}
  </section>;
}
