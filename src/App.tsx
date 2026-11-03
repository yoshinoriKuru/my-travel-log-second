import { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

function App() {
  const mapContainer = useRef<HTMLDivElement>(null);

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

    return () => {
      resizeObserver.disconnect();
      map.remove();
    };
  }, []);

  return (
    // 画面全体を縦並び（フレックスボックス）のコンテナにします
    <div style={{ display: 'flex', flexDirection: 'column', width: '100vw', height: '100vh', margin: 0, padding: 0, overflowY: 'auto' }}>
      
      {/* 🗺️ 地図エリア：画面上部に高さをしっかり固定（例: 400px）して配置 */}
      <div style={{ width: '100%', height: '400px', position: 'relative', flexShrink: 0, backgroundColor: '#e5e5e5' }}>
        <div ref={mapContainer} style={{ width: '100%', height: '100%' }} />
      </div>

      {/* 📝 今後ここに「入力フォーム」や「カードリスト」を追加していきます */}
      <div style={{ padding: '20px', flexGrow: 1, backgroundColor: '#f8f9fa' }}>
        <h2 style={{ margin: '0 0 10px 0', color: '#333' }}>旅の記録ポートフォリオ</h2>
        <p style={{ color: '#666' }}>ここに今後、入力フォームとカードリストが連なります！</p>
      </div>

    </div>
  );
}

export default App;
