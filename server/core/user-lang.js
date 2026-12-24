// A user's saved language (app_users.language_preference, set from the
// app's language switch): 'en' | 'es', or null when we don't know it (no
// account yet, or no choice saved). Callers use null to fall back to both
// languages. Never throws.

'use strict';

const pick = (v) => {
  const s = String(v || '').toLowerCase();
  if (!s) return null;
  return s.startsWith('en') ? 'en' : 'es';
};

const langOfEmail = async (supabase, email) => {
  const e = String(email || '').trim().toLowerCase();
  if (!supabase || !e) return null;
  try {
    const { data } = await supabase.from('app_users').select('language_preference').eq('email', e).limit(1).maybeSingle();
    return pick(data && data.language_preference);
  } catch (_e) { return null; }
};

const langOfUid = async (supabase, uid) => {
  if (!supabase || !uid) return null;
  try {
    const { data } = await supabase.from('app_users').select('language_preference').eq('uid', String(uid)).maybeSingle();
    return pick(data && data.language_preference);
  } catch (_e) { return null; }
};

// One language's text for `lang`, or "es / en" when unknown.
const both = (lang, es, en) => (lang === 'en' ? en : lang === 'es' ? es : `${es} / ${en}`);

module.exports = { langOfEmail, langOfUid, both };
