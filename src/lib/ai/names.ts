// AIが会社名を1字違いで書く誤り（「サンプル歯科」→「サンプル歯医」など）を見つける

/** 文章の中から、本当の会社名と1字だけ違う言葉を探す。短い名前はふつうの言葉と重なるので調べない */
export function misspelledNames(text: string, names: string[]): string[] {
  // 正しい会社名の部分は先に消しておく。長い名前から消し、名前の一部だけが残らないようにする
  let rest = text;
  for (const name of names.toSorted((a, b) => b.length - a.length))
    rest = rest.replaceAll(name, "\n");
  const found = new Set<string>();
  for (const name of names) {
    if (name.length < 4) continue;
    for (let i = 0; i + name.length <= rest.length; i++) {
      const part = rest.slice(i, i + name.length);
      if (part.includes("\n")) continue;
      const different = [...name].filter((char, k) => char !== part[k]).length;
      if (different === 1) found.add(part);
    }
  }
  return [...found];
}
