import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabaseClient';
import { Auth } from './Auth';

// 💡 旅の記録1件分のデータの（型）を定義します(Supabaseのテーブル構造に合わせる)
interface TravelRecord {
  id: string;
  user_id?: string;
  area_name: string,
  place_name: string,
  recommendation: string,
  image_url: string   // 写真データを保存する
  lat: number,    // 緯度
  lng: number,    // 経度
}

// const INITIAL_DUMMY_DATA: TravelRecord[] = [
//   { id: '1', 
//     area_name: '東京都', 
//     place_name: '東京タワー', 
//     recommendation: '近くのクレープ屋さんが絶品！', 
//     // image: 'https://unsplash.com',
//     image_url: 'https://images.unsplash.com/photo-1777824199698-358ec0ccfbc3?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
//     lat: 35.6586, 
//     lng: 139.7454 
//   },
//   { id: '2', 
//     area_name: '東京都', 
//     place_name: '浅草寺', 
//     recommendation: '仲見世通りの出来立て人形焼がおいしい', 
//     // image: 'https://unsplash.com',
//     image_url: 'https://images.unsplash.com/photo-1763774978899-74480eee6ff9?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
//     lat: 35.7134032, 
//     lng: 139.7955265 
//   },
// ];

function App() {
  // ログイン状態(セッション)を管理するState
  const [session, setSession] = useState<Session | null>(null);
  
  // 地図を入れるための空の「器（箱）」を予約
  const mapContainer = useRef<HTMLDivElement>(null);
  // 地図の「頭脳（オブジェクト）」を、関数の外や別の場所からも操作できるように保存する
  const mapRef = useRef<maplibregl.Map | null>(null);
  // 画面に立っているピン（マーカー）たちを管理するリスト
  const markersRef = useRef<{ [key: string]: maplibregl.Marker }>({});

  // 📝 入力フォームの状態管理（useState）
  const [areaName, setAreaName] = useState('')
  const [placeName, setPlaceName] = useState('');
  const [recommendation, setRecommendation] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);    // ファイル選択欄をクリアにするためのカウンター

  // 編集・読み込み状態の管理
  // 現在編集中のレコードIDを管理するState(nullの時は新規登録モード)
  const [editId, setEditId] = useState<string | null>(null); 
  // 起動時の初期フラグ
  const [isLoading, setIsLoading] = useState(false);
  
  // 🗂️ 旅の記録リスト
  const [records, setRecords] = useState<TravelRecord[]>([]);

  // ログイン状態の変化を監視する処理
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const { 
      data: { subscription }, 
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  },[]);

  // 共通関数：地図にピンを１本立てる
  const addMarkerToMap = (map: maplibregl.Map, record: TravelRecord) => {
    // 既に同じIDのピンがあれば重ねて作らないようにスキップ
    if (markersRef.current[record.id]) return;

    // ピンをクリックした時のポップアップの中に<img>タグを設定
    const popupHTML = `
      <div style="padding: 4px; max-width: 200px;">
        <img src="${record.image_url}" style="width: 100%; height: 100px; object-fit: cover; border-radius: 4px; margin-bottom: 8px;" alt="${record.place_name}" />
        <h4 style="margin: 0 0 4px 0; color: #111827;">✈️ [${record.area_name}] ${record.place_name}</h4>
        <p style="margin: 0; color: #4b5563; font-size: 12px;">${record.recommendation}</p>
      </div>
    `;

    // ピン（マーカー）を作成
    const marker = new maplibregl.Marker()
      .setLngLat([record.lng, record.lat])    // [経度、緯度]の順番
      .setPopup(new maplibregl.Popup({ offset: 25 }).setHTML(popupHTML))
      .addTo(map);
    
    // 管理リストに保存
    markersRef.current[record.id] = marker;
  };

  // Supabaseから全データを取得する関数(Read)
  const fetchRecords = async () => {
    const { data, error } = await supabase
      .from('travel_records')
      .select('*')
      .order('created_at', { ascending: true });
      
    if (error) {
      console.log('データ取得エラー', error);
      return;
    }

    if (data) {
      setRecords(data);
      if (mapRef.current) {
        data.forEach((record) => addMarkerToMap(mapRef.current!, record));
      }
    }
  };

  // ログイン状態 (session)が有効になった時だけ地図を描写する 
  useEffect(() => {
    if (!session || !mapContainer.current) return;

    const timer = setTimeout(() => {
      if (!mapContainer.current) return;

      const map = new maplibregl.Map({
        container: mapContainer.current,
        style: {
          version: 8,
          sources: {
            gsi: {
              type: 'raster',
              tiles: ['https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png'],        // 標準
              // tiles: ['https://cyberjapandata.gsi.go.jp/xyz/blank/{z}/{x}/{y}.png'],   // 白地図
              // tiles: ['https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png'],    // 淡色地図　標準モデルより表示が簡素化されている
              // tiles: ['https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg'], //写真 文字の無い最新の衛星画像（拡張子がこれだけ.jpgなので注意）
              // tiles: ['https://cyberjapandata.gsi.go.jp/xyz/relief/{z}/{x}/{y}.png'],    // 色別標高図（高低差で色分けされた地図）
              tileSize: 256,
              attribution: '地理院タイル',
            },
          },
          layers: [
            {
              id: 'gsi-layer',
              type: 'raster',
              source: 'gsi',
              minzoom: 0,
              maxzoom: 18,
            },
          ],
        },
        center: [137.0, 36.5],    // デフォルト[137.0, 38.0] 立体的にする[136.5, 37.5]
        zoom: 5,                  // デフォルト5 立体的にする4.8
        pitch: 50,                // デフォルトは無し 地図を50度斜めに傾ける（3D効果）
        // bearing: -25,             // デフォルトは無し 日本列島が斜め横を向くように-25度回転させる  
      });
      
      // 地図の頭脳を保存
      mapRef.current = map;

      // 初期データを地図の上にピン留めする
      map.on('load', ()=>{
        map.resize();
        fetchRecords();
      });

      // 画面サイズが変わった時に地図を自動でリサイズする命令
      const resizeObserver = new ResizeObserver(() => {
        if(mapRef.current) {
          mapRef.current.resize();
        }
      });
      if (mapContainer.current) {
        resizeObserver.observe(mapContainer.current);
      }
    }, 100);

    // クリーンアップ関数
    return () => {
      clearTimeout(timer);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      markersRef.current = {};
    };
  }, [session]);

  // 画像ファイルが選択された時に、ブラウザ用URLに変換する処理
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
    }
  };

  // 画像をSupabase Storageにアップロードして公開URLを返す関数
  const uploadImage = async (file: File): Promise<string> => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${crypto.randomUUID()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from('travel-images')
      .upload(fileName, file);

    if (uploadError) {
      throw uploadError;
    }

    const { data } = supabase.storage
      .from('travel-images')
      .getPublicUrl(fileName);

    return data.publicUrl;
  };


  // 💾 保存ボタンを押した時の処理（保存とNominatim APIとの通信）(Create / Update)
  const handleSave = async (e: React.SubmitEvent) => {
    e.preventDefault();
    // もし入力欄が空っぽなら処理を中止
    if(!areaName.trim() || !placeName.trim() || !recommendation.trim() || isLoading || !session) return;

    setIsLoading(true);

    try {
      // 検索キーワードを作成（都道府県名 + 観光地名）
      const searchKeyword = `${areaName} ${placeName}`;

      // 🌐 Nominatim APIを使って、入力された場所の名前から緯度経度を検索します（無料・認証不要)
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(searchKeyword)}&format=json&limit=1`
      );
      const geoData = await response.json();

      // もし指定された場所が見つからなかった場合
      if (!geoData || geoData.length == 0) {
        alert('指定された場所の座標が見つかりませんでした。別の名前で試して下さい。');
        setIsLoading(false);
        return;
      }

      // 見つかったデータから緯度と経度を数字として取得
      const lat = parseFloat(geoData[0].lat);  // 緯度(latitude)
      const lng = parseFloat(geoData[0].lon);  // 経度(longitude)

      let uploadedImageUrl = '/no_image_logo.png';
      if (imageFile) {
        uploadedImageUrl = await uploadImage(imageFile);
      };

      // 【編集モードの時：Updateの処理】
      if (editId) {
        const targetRecord = records.find((r) => r.id === editId);
        const finalImageUrl = imageFile ? uploadedImageUrl : (targetRecord?.image_url || uploadedImageUrl);
        
        const { error } = await supabase
          .from('travel_records')
          .update({
            area_name: areaName,
            place_name: placeName,
            recommendation: recommendation,
            image_url: finalImageUrl,
            lat: lat,
            lng: lng,           
          })
          .eq('id', editId);
        
        if (error) throw error;

        // 古いピンを削除して再取得
        markersRef.current[editId]?.remove();
        delete markersRef.current[editId];
        setEditId(null);    // 編集が終わったのでモードを通常リセット
      } else {
        // 【新規登録モード: Createの処理】新規作成時にログイン中のユーザーID（user_id）を一緒に保存する
        const { error } = await supabase
          .from('travel_records')
          .insert([
            {
              user_id: session.user.id,
              area_name: areaName,
              place_name: placeName,
              recommendation: recommendation,
              image_url: uploadedImageUrl,
              lat: lat,
              lng: lng,
            },
          ]);

        if (error) throw error;
      }

      // 最新データを再取得して画面とピンを更新
      await fetchRecords();

      // 地図に新しいピンを立てて、その場所へカメラをスムーズに移動させる
      if (mapRef.current) {
        // 編集後の最新データオブジェクトを取得(新規か更新かに関わらずカメラ移動用)
        mapRef.current.flyTo({
          center: [lng, lat],
          zoom: 12,
          essential: true
        });
      }

      // 次の入力のためにフォームをリセット
      setAreaName('');
      setPlaceName('');
      setRecommendation('');
      setImageFile(null);
      setFileInputKey((prev) => prev + 1);
    } catch (error) {
      console.error('保存エラー', error);
      alert('データを保存中にエラーが発生しました。');
    } finally {
      setIsLoading(false);
    }
  };

  // カードの「編集」ボタンが押された時の処理
  const startEdit = (e: React.MouseEvent, record: TravelRecord) => {
    e.stopPropagation();    // カード全体のクリックイベント（地図移動）が発動するのを防ぐ
    setEditId(record.id);
    setAreaName(record.area_name);
    setPlaceName(record.place_name);
    setRecommendation(record.recommendation);
    setImageFile(null);     // 画像はフォーム上では一旦空欄（変更したい時だけ上書き）にする
    setFileInputKey((prev) => prev + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });      // 画面の一番上（フォームがある場所）へスムーズにスクロールさせる
  };

  // 編集を途中でやめる処理
  const cancelEdit = () => {
    setEditId(null);
    setAreaName('');
    setPlaceName('');
    setRecommendation('');
    setImageFile(null);
    setFileInputKey((prev) => prev + 1);
  };

  // カードの「削除」ボタンが押された時の処理
  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!window.confirm('この旅の記録を削除してもいいですか？')) return;

    try {
      const { error } = await supabase
        .from('travel_records')
        .delete()
        .eq('id', id);
    
      if (error) throw error;

      // 1. 地図から本物のピンを消去して、管理リストからも消去
      if (markersRef.current[id]) {
        markersRef.current[id].remove();
        delete markersRef.current[id];
      }

      // 2. 削除対象のID「以外」のデータを残した新しいリストを作ってStateを更新
      const filteredRecords = records.filter(rec => rec.id !== id);
      setRecords(filteredRecords);

      // もし編集中のデータを消された場合は、編集モードを安全にキャンセル
      if (editId === id) {
        cancelEdit();
      }
    } catch (error) {
      console.error('削除エラー:', error);
      alert('削除中にエラーが発生しました。');
    }
  };

  // 🗺️ 下部のカードをクリックしたときに、そのピンの場所へ地図をジャンプさせる処理
  const handleCardClick = (record: TravelRecord) => {
    if (mapRef.current) {
      mapRef.current.flyTo({
        center: [record.lng, record.lat],
        zoom: 13,
        essential: true
      });
      // ピンの吹き出し（ポップアップ）も自動で開く
      markersRef.current[record.id]?.togglePopup();
    }
  };

  // ログアウト処理
  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  // 未ログイン時はログイン・新規登録画面（Auth）を表示する
  if (!session) {
    return <Auth />
  }

  return (
    // 画面全体を縦並び（フレックスボックス）のコンテナにします
    <div style={{ display: 'flex', flexDirection: 'column', width: '100vw', height: '100vh', margin: 0, padding: 0, boxSizing: 'border-box', position: 'fixed',top: 0, left: 0, overflowY: 'auto', backgroundColor: '#f3f4f6' }}>
      
      {/* ヘッダーバー（ログインユーザー表示＆ログアウトボタン） */}
      <header style={{ backgroundColor: '#1f2937', color: '#ffffff', padding: '12px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
        <span style={{ fontWeight: '700', fontSize: '1.1rem' }}>✈️ 旅の記録ポートフォリオ</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <span style={{ fontSize: '0.85rem', color: '#d1d5db' }}>{session.user.email}</span>
          <button onClick={handleLogout} style={{ backgroundColor: '#4b5563', color: '#ffffff', border: 'none', padding: '6px 14px', borderRadius: '6px', fontSize: '0.85rem', cursor: 'pointer' }}>
            ログアウト
          </button>
        </div>
      </header>

      {/* 🗺️ 地図エリア */}
      <div style={{ width: '100%', height: '550px', position: 'relative', flexShrink: 0, boxShadow:'0 2px 8px rgba(0,0,0,0.15)' }}>
        <div ref={mapContainer} style={{ width: '100%', height: '100%' }} />
      </div>

      {/* 📝 メインコンテンツエリア */}
      <div style={{ maxWidth: '1200px', width: '100%', margin: '0 auto', padding: '24px', boxSizing: 'border-box' }}>

        {/* 📥 入力フォームのカード */}
        <div style={{ backgroundColor: editId ? '#eff6ff' : '#ffffff', padding: '24px', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', marginBottom: '32px', border: editId ? '2px solid #3b82f6' : '2px solid transparent', transition: 'all 0.3s' }}>
          <h3 style={{ margin: '0 0 16px 0', color: '#1f2937', fontSize: '1.25rem' }}>
            { editId ? '旅の記録を編集する' : '📝 新しい旅先を写真と一緒に記録する'}
          </h3>
          <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
              {/* 都道府県名 */}
              <div style={{ flex: '1', minWidth: '150px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.875rem', fontWeight: '600', color: '#4b5563' }}>都道府県名</label>
                <input type="text" value={areaName} onChange={(e) => setAreaName(e.target.value)} placeholder="例: 東京都、北海道" style={{ width: '100%', padding: '10px 12px', borderRadius: '6px', border: '1px solid #d1d5db', fontSize: '1rem', boxSizing: 'border-box' }} required/>
              </div>
              
              {/* 観光地名 */}
              <div style={{ flex: '2', minWidth: '200px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.875rem', fontWeight: '600', color: '#4b5563' }}>旅行先・観光地名</label>
                <input type="text" value={placeName} onChange={(e) => setPlaceName(e.target.value)} placeholder="例: 東京タワー、金閣寺" style={{ width: '100%', padding: '10px 12px', borderRadius: '6px', border: '1px solid #d1d5db', fontSize: '1rem', boxSizing: 'border-box' }} required />
              </div>
              
              {/* 写真 */}
              <div style={{ flex: '2', minWidth: '200px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.875rem', fontWeight: '600', color: '#4b5563' }}>旅先の写真 {editId && '(変更時のみ選択)'}</label>
                <input type="file" key={fileInputKey} accept="image/*" onChange={handleImageChange} style={{ width: '100%', fontSize: '0.875rem', color: '#4b5563', boxSizing: 'border-box' }} />
              </div>
                        
            </div>
            
            {/* おすすめ */}
            <div style={{ width: '100%' }}>
              <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.875rem', fontWeight: '600', color: '#4b5563' }}>現地のおすすめ（食事先や感想など）</label>
              <input type="text" value={recommendation} onChange={(e) => setRecommendation(e.target.value)} placeholder="例: 近くのクレープ屋さんが美味しい！" style={{ width: '100%', padding: '10px 12px', borderRadius: '6px', border: '1px solid #d1d5db', fontSize: '1rem', boxSizing: 'border-box' }} required />
            </div>
            
            {/* 編集モード中のみ、キャンセルボタンを横に並べて表示する */}
            <div style={{ display: 'flex', gap: '12px', alignSelf: 'flex-end' }}>
              {editId && (
                <button type='button' onClick={cancelEdit} disabled={isLoading} style={{ backgroundColor: '#9ca3af', color: '#ffffff', padding: '10px 24px', borderRadius: '6px', border: 'none', fontSize: '1rem', fontWeight: '600', cursor: 'pointer' }}>
                  キャンセル
                </button>
              )}
              <button type="submit" disabled={isLoading} style={{ backgroundColor: isLoading ? '#93c5fd' : (editId ? '#10b981' : '#2563eb'), color: '#ffffff', padding: '10px 24px', borderRadius: '6px', border: 'none', fontSize: '1rem', fontWeight: '600', cursor: 'pointer' }}>
                {isLoading ? '通信中…' : (editId ? '📝 変更を更新する' : '旅の記録を保存')}
              </button>
            </div>
          </form>
        </div>
        
        {/* 🗺️ 旅の記録リスト（写真付きカード一覧表示） */}
        <div style={{ backgroundColor: '#ffffff', padding: '24px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #e5e7eb' }}>
          <h3 style={{ margin: '0 0 16px 0', color: '#1f2937', fontSize: '1.25rem' }}>
            🗺️ みんなの旅の思い出
          </h3>
          {records.length === 0 ? (
            <p style={{ color: '#6b7280', textAlign: 'center', padding: '20px 0' }}>まだ記録がありません。上のフォームから最初の旅先を追加してみましょう！</p>
          ) : (
              // {/* グリッドレイアウトでカードを横並びに配置（画面幅に合わせて自動調整） */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px' }}>
              {records.map((record) => {
                // 自分の投稿かどうかを判定
                const isMyPost = record.user_id === session.user.id;

                return (
                  <div
                    key={record.id}
                    onClick={() => handleCardClick(record)}
                    style={{
                      backgroundColor: '#f9fafb',
                      borderRadius: '12px',
                      border: '1px solid #e5e7eb',
                      transition: 'transform 0.2s',
                      cursor: 'pointer',
                      overflow: 'hidden',
                      boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
                    }}
                  >
                    {/* カードの上半分に写真を表示 */}
                    <div style={{ width: '100%', height: '160px', overflow: 'hidden', position: 'relative',}} >
                      <img
                        src={record.image_url}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        alt={record.place_name}
                      />
                      <span
                        style={{
                          position: 'absolute',
                          top: '12px',
                          left: '12px',
                          fontSize: '0.75rem',
                          fontWeight: '700',
                          backgroundColor: '#2563eb',
                          color: '#ffffff',
                          padding: '4px 8px',
                          borderRadius: '4px',
                        }}
                      >
                        {record.area_name}
                      </span>

                      {/* 自分の投稿の時だけ「編集」「削除」ボタンを表示する */}
                      {isMyPost && (
                        <div
                          style={{
                            position: 'absolute',
                            top: '12px',
                            right: '12px',
                            display: 'flex',
                            gap: '6px',
                          }}
                        >
                          <button
                            onClick={(e) => startEdit(e, record)}
                            style={{
                              fontSize: '0.75rem',
                              fontWeight: '700',
                              backgroundColor: '#ffffff',
                              color: '#374151',
                              padding: '4px 10px',
                              borderRadius: '4px',
                              border: '1px solid #d1d5db',
                              cursor: 'pointer',
                              boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                            }}
                          >
                            編集
                          </button>
                          <button
                            onClick={(e) => handleDelete(e, record.id)}
                            style={{
                              fontSize: '0.75rem',
                              fontWeight: '700',
                              backgroundColor: '#ef4444',
                              color: '#ffffff',
                              padding: '4px 10px',
                              borderRadius: '4px',
                              border: 'none',
                              cursor: 'pointer',
                              boxShadow: '0 2px 4px rgba(239,68,68,0.2)',
                            }}
                          >
                            削除
                          </button>
                        </div>
                      )}
                    </div>
                    {/* カードの下半分に文字情報を表示する */}
                    <div style={{ padding: '16px' }}>
                      <h4 style={{ margin: '0 0 8px 0', color: '#111827', fontSize: '1.125rem' }}>
                        ✈️ {record.place_name}
                      </h4>
                      <p style={{ margin: 0, color: '#4b5563',　fontSize: '0.9rem', lineHeight: '1.5',}} >
                        {record.recommendation}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
