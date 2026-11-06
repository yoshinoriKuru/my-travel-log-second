import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

// 💡 旅の記録1件分のデータの（型）を定義します
interface TravelRecord {
  id: string;
  areaName: string,
  placeName: string,
  recommendation: string,
  lat: number,    // 緯度
  lng: number,    // 経度
}

function App() {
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
  
  // 🗂️ 画面下部に並べる「仮の旅の記録リスト（ダミーデータ）」
  const [records, setRecords] = useState<TravelRecord[]>([
    { id: '1', areaName: '東京都', placeName: '東京タワー', recommendation: '近くのクレープ屋さんが絶品！', lat: 35.6586, lng: 139.7454 },
    { id: '2', areaName: '東京都', placeName: '浅草寺', recommendation: '仲見世通りの出来立て人形焼がおいしい', lat: 35.7418, lng: 139.7967 },
  ]);

  // 共通：地図にピンを１本立てる関数
  const addMarkerToMap = (map: maplibregl.Map, record: TravelRecord) => {
    // 既に同じIDのピンがあれば重ねて作らないようにスキップ
    if (markersRef.current[record.id]) return;

    // 本物のピン（マーカー）を作成
    const marker = new maplibregl.Marker()
      .setLngLat([record.lng, record.lat])    // [経度、緯度]の順番
      .setPopup(new maplibregl.Popup({ offset: 25 }).setHTML(`<h4>✈️ [${record.areaName}] 📍 ${record.placeName}</h4><p>${record.recommendation}</p>`))
      .addTo(map);
    
    // 管理リストに保存
    markersRef.current[record.id] = marker;
  };

  useEffect(() => {
    if (!mapContainer.current) return;

    const map = new maplibregl.Map({
      container: mapContainer.current,
      style: {
        version: 8,
        sources: {
          gsi: {
            type: 'raster',
            tiles: ['https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png'],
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
      records.forEach(record => addMarkerToMap(map, record));
    });

    // 画面サイズが変わった時に地図を自動でリサイズする命令
    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });

    if (mapContainer.current) {
      resizeObserver.observe(mapContainer.current);
    }

    // クリーンアップ関数
    return () => {
      resizeObserver.disconnect();
      map.remove();
    };
  }, []);

  // 💾 保存ボタンを押した時の処理（Nominatim APIとの通信）
  const handleSave = async (e: React.SubmitEvent) => {
    e.preventDefault();
    // もし入力欄が空っぽなら処理を中止
    if(!areaName.trim() || !placeName.trim() || !recommendation.trim()) return;

    try {
      // 検索キーワードを作成（都道府県名 + 観光地名）
      const searchKeyword = `${areaName} ${placeName}`;

      // 🌐 Nominatim APIを使って、入力された場所の名前から緯度経度を検索します（無料・認証不要)
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(searchKeyword)}&format=json&limit=1`
      );
      const data = await response.json();

      // もし指定された場所が見つからなかった場合
      if (!data || data.length == 0) {
        alert('指定された場所の座標が見つかりませんでした。別の名前で試して下さい。');
        return;
      }

      // 見つかったデータから緯度と経度を数字として取得
      const lat = parseFloat(data[0].lat);  // 緯度(latitude)
      const lng = parseFloat(data[0].lon);  // 経度(longitude)

      // 新しい旅の記録データを作成
      const newRecord: TravelRecord = {
        id: crypto.randomUUID(),
        areaName: areaName,
        placeName: placeName,
        recommendation: recommendation,
        lat: lat,
        lng: lng,
      }; 

      // 今あるリスト(records)に新しいデータを追加する
      setRecords([...records, newRecord]);

      // 地図に新しいピンを立てて、その場所へカメラをスムーズに移動させる
      if (mapRef.current) {
        addMarkerToMap(mapRef.current, newRecord);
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

    } catch (error) {
      console.error(error);
      alert('場所の検索中に通信エラーが発生しました。');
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

  return (
    // 画面全体を縦並び（フレックスボックス）のコンテナにします
    <div style={{ display: 'flex', flexDirection: 'column', width: '100vw', height: '100vh', margin: 0, padding: 0, overflowY: 'auto', backgroundColor: '#f3f4f6' }}>
      
      {/* 🗺️ 地図エリア：画面上部に高さをしっかり固定（例: 400px）して配置 */}
      <div style={{ width: '100%', height: '550px', position: 'relative', flexShrink: 0, boxShadow:'0 2px 4px rgba(0,0,0,0.1)' }}>
        <div ref={mapContainer} style={{ width: '100%', height: '100%' }} />
      </div>

      {/* 📝 メインコンテンツエリア */}
      <div style={{ maxWidth: '1200px', width: '100%', margin: '0 auto', padding: '24px', boxSizing: 'border-box' }}>

        {/* 📥 入力フォームのカード */}
        <div style={{ backgroundColor: '#ffffff', padding: '24px', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', marginBottom: '32px' }}>
          <h3 style={{ margin: '0 0 16px 0', color: '#1f2937', fontSize: '1.25rem' }}>
            📝 新しい旅先を記録する
          </h3>
          <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
              <div style={{ flex: '1', minWidth: '150px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.875rem', fontWeight: '600', color: '#4b5563' }}>都道府県名</label>
                <input type="text" value={areaName} onChange={(e) => setAreaName(e.target.value)} placeholder="例: 東京都、北海道" style={{ width: '100%', padding: '10px 12px', borderRadius: '6px', border: '1px solid #d1d5db', fontSize: '1rem', boxSizing: 'border-box' }} required/>
              </div>
              
              <div style={{ flex: '1', minWidth: '250px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.875rem', fontWeight: '600', color: '#4b5563' }}>旅行先・観光地名</label>
                <input type="text" value={placeName} onChange={(e) => setPlaceName(e.target.value)} placeholder="例: 東京タワー、金閣寺" style={{ width: '100%', padding: '10px 12px', borderRadius: '6px', border: '1px solid #d1d5db', fontSize: '1rem', boxSizing: 'border-box' }} required />
              </div>
              
              <div style={{ flex: '2', minWidth: '300px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.875rem', fontWeight: '600', color: '#4b5563' }}>現地のおすすめ（食事先や感想など）</label>
                <input type="text" value={recommendation} onChange={(e) => setRecommendation(e.target.value)} placeholder="例: 近くのクレープ屋さんが美味しい！" style={{ width: '100%', padding: '10px 12px', borderRadius: '6px', border: '1px solid #d1d5db', fontSize: '1rem', boxSizing: 'border-box' }} required />
              </div>
            </div>
            <button type="submit" style={{ alignSelf: 'flex-end', backgroundColor: '#2563eb', color: '#ffffff', padding: '10px 24px', borderRadius: '6px', border: 'none', fontSize: '1rem', fontWeight: '600', cursor: 'pointer', transition: 'background-color 0.2s', boxShadow: '0 2px 4px rgba(37,99,235,0.2)' }}>
              旅の記録を保存
            </button>
          </form>
        </div>
        
        {/* 🗺️ 旅の記録リスト（カード一覧表示） */}
        <div style={{ backgroundColor: '#ffffff', padding: '24px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #e5e7eb' }}>
          <h3 style={{ margin: '0 0 16px 0', color: '#1f2937', fontSize: '1.25rem' }}>
            🗺️ あなたの旅の思い出
          </h3>
          {/* グリッドレイアウトでカードを横並びに配置（画面幅に合わせて自動調整） */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px' }}>
            {records.map((record) => (
              <div key={record.id} onClick={() => handleCardClick(record)} style={{ backgroundColor: '#f9fafb', padding: '20px', borderRadius: '10px', border: '1px solid #e5e7eb', transition: 'transform 0.2s', cursor: 'pointer' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: '700', backgroundColor: '#e0f2fe', color: '#0369a1', padding: '4px 8px', borderRadius: '4px', marginBottom: '8px', display: 'inline-block' }}>
                  {record.areaName}
                </span>
                <h4 style={{ margin: '0 0 8px 0', color: '#111827', fontSize: '1.125rem' }}>
                  📍 {record.placeName}   {/*📍 ✈️ 🧳 🌐 📌 🗺️ 🗼 📷 🎨 ✨*/}
                </h4>
                <p style={{ margin: 0, color: '#4b5563', fontSize: '0.925rem', lineHeight: '1.5' }}>
                  {record.recommendation}
                </p>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}

export default App;
