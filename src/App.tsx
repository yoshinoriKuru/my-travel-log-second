import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

// 💡 旅の記録1件分のデータの（型）を定義します
interface TravelRecord {
  id: string;
  placeName: string,
  recommendation: string,
}

function App() {
  const mapContainer = useRef<HTMLDivElement>(null);

  // 📝 入力フォームの文字を管理するための状態（State）
  const [placeName, setPlaceName] = useState('');
  const [recommendation, setRecommendation] = useState('');
  
  // 🗂️ 画面下部に並べる「仮の旅の記録リスト（ダミーデータ）」
  const [records, setRecords] = useState<TravelRecord[]>([
    { id: '1', placeName: '東京タワー', recommendation: '近くのクレープ屋さんが絶品！' },
    { id: '2', placeName: '浅草寺', recommendation: '仲見世通りの出来立て人形焼がおいしい' },
    { id: '3', placeName: '富士山', recommendation: '五合目から見る雲海が最高でした' },
  ]);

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
      center: [137.0, 38.0],
      zoom: 5,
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

  // 💾 保存ボタンを押した時の処理（今回はまだ形だけ）
  const handleSave = (e: React.SubmitEvent) => {
    e.preventDefault();
    alert(`保存ボタンが押されました！\n場所: ${placeName}\nおすすめ: ${recommendation}`)
  };

  return (
    // 画面全体を縦並び（フレックスボックス）のコンテナにします
    <div style={{ display: 'flex', flexDirection: 'column', width: '100vw', height: '100vh', margin: 0, padding: 0, overflowY: 'auto' }}>
      
      {/* 🗺️ 地図エリア：画面上部に高さをしっかり固定（例: 400px）して配置 */}
      <div style={{ width: '100%', height: '400px', position: 'relative', flexShrink: 0, backgroundColor: '#e5e5e5' }}>
        <div ref={mapContainer} style={{ width: '100%', height: '100%' }} />
      </div>

      {/* 📝 メインコンテンツエリア */}
      <div style={{ maxWidth: '1200px', width: '100%', margin: '0 auto', padding: '24px', boxSizing: 'border-box', backgroundColor: "tomato"}}>

        {/* 📥 入力フォームのカード */}
        <div style={{ backgroundColor: '#ffffff', padding: '24px', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', marginBottom: '32px' }}>
          <h3 style={{ margin: '0 0 16px 0', color: '#1f2937', fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            📝 新しい旅先を記録する
          </h3>
          <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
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
        <div>
          <h3 style={{ margin: '0 0 16px 0', color: '#1f2937', fontSize: '1.25rem' }}>
            🗺️ あなたの旅の思い出
          </h3>
          {/* グリッドレイアウトでカードを横並びに配置（画面幅に合わせて自動調整） */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px' }}>
            {records.map((record) => (
              <div key={record.id} style={{ backgroundColor: '#ffffff', padding: '20px', borderRadius: '10px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', border: '1px solid #e5e7eb', transition: 'transform 0.2s', cursor: 'pointer' }}>
                <h4 style={{ margin: '0 0 8px 0', color: '#111827', fontSize: '1.125rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  📍 {record.placeName}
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
