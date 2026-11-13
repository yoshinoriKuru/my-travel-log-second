import { createClient } from '@supabase/supabase-js';

// .envファイルから安全にURLとキーを読み込む
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// もし設定が漏れていたらエラーを出す（安全装置）
if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('SupabaseのURLまたはAnon Keyが、.envファイルに設定さていません。');
}

// Supabaseと通信するためのクライアント（窓口）を作成して公開
export const supabase = createClient(supabaseUrl, supabaseAnonKey);