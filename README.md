# racegame

36頭の1シーズン(全31レース)を追い、戦績から見えない能力を推測して馬券を買う、ブラウザの競馬予想ゲーム。
仕様は [keiba-game-spec.md](keiba-game-spec.md)、実装で決めた細部は [NOTES.md](NOTES.md) にあります。

```sh
npm install
npm run dev        # 開発用に起動
npm test           # テスト
npm run balance    # バランスの検証(1,500シーズン)
npm run build      # 公開用ファイルを dist/ に出力(サブパス配下でも動く)
```

係数、レース、オッズ、表示の設定は `src/config/` にまとまっています。

## 公開

`main` に取り込むと、`.github/workflows/pages.yml` がテストとビルドを行い、GitHub Pages へ公開します。
初回だけ、リポジトリの Settings → Pages で Source を「GitHub Actions」にしてください。
