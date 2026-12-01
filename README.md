# FF14 Raid Board（リアルタイム共同編集レイド攻略図ツール）

FF14の零式・絶などのレイド攻略図（散開図・ギミック処理図・タイムライン解説）をブラウザ上で作成し、URLを共有して複数人でリアルタイム共同編集できるWebツールです。

## 主な機能

- **アリーナ設定**: 円形 / 正方形フィールド切替、サイズ調整、グリッド（4/8/12/16分割）、方角ラベル（N/E/S/W）、背景画像アップロード＆透過度調整
- **ロール & マーカー**: `MT / ST / H1 / H2 / D1〜D4` ロールアイコン、ターゲットサークル付き `BOSS / ADD`（背面方向指定表示・向き回転対応）、フィールドマーカー `A〜D / 1〜4`
- **AoE & ギミック図形**: 円形AoE、ドーナツAoE、扇形AoE、直線AoE、頭割り、距離減衰、散開範囲、塔ギミック、ノックバック、移動矢印（破線切替・端点ドラッグ対応）、テキスト注釈
- **フェーズ / スライド管理**: 複数スライドの追加・複製・並べ替え・削除、フェーズ名・ギミック解説メモ、自動再生モード
- **リアルタイム共同編集（クラウドBaaS / ローカル両対応）**:
  - **Supabase モード**: Supabase Realtime（Broadcast + Presence）と PostgreSQL 永続化により、ルームURL（`?room=xxxx`）を共有するだけで複数人同時編集・ライブカーソル表示が可能
  - **ローカルモード（設定不要）**: Supabase未設定時でも自動動作し、`BroadcastChannel` + `localStorage` で同一ブラウザの別タブ間リアルタイム共同編集がそのまま試せます
- **エクスポート / インポート**: 現在のスライドの高解像度PNG書き出し、プロジェクト全体のJSON書き出し・読み込み

## ローカル起動方法

```bash
npm install
npm run dev
```

## Supabase クラウド共同編集のセットアップ

1. [Supabase](https://supabase.com/) で無料プロジェクトを作成
2. Supabase Dashboard の **SQL Editor** で `supabase/schema.sql` のSQLを実行
3. 以下のいずれかの方法で `Project URL` と `Anon Public Key` を設定：
   - **方法A（環境変数）**: `.env.example` を `.env.local` にコピーして `VITE_SUPABASE_URL` と `VITE_SUPABASE_ANON_KEY` を記入
   - **方法B（画面から設定）**: アプリ右上の **「共有 / クラウド」** ボタンから入力して「保存して接続」
4. 表示されるルームURL（例: `https://your-site/?room=raid-xxxxxx`）を固定メンバーに共有すると、リアルタイム共同編集が始まります。
