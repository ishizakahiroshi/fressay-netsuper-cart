import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const skill = read('skills/fressay-netsuper-cart/SKILL.md');
function section(title) {
  const body = skill.split('\n' + title + '\n')[1];
  assert.ok(body, title);
  return body.split(/^##+ /m)[0];
}
const start = section('## 利用者に先にしてもらうこと');
const check = section('### 5. カート画面で確かめる');
const report = section('### 6. 一覧を見せて止まる');

test('ログイン・入店済みなら、お気に入りが空でも始められる', () => {
  const required = start.match(/^\d+\. .+$/gm);
  assert.equal(required.length, 2);
  assert.match(required[0], /ログイン/);
  assert.match(required[1], /配達の便を選んで入店/);
  assert.match(start, /次の 2 つ.*止まり/);
});

test('名前の合うお気に入りが複数あれば選択を待つ', () => {
  const tip = read('README.md').split('\n').find(line => line.includes('いつも買う品'));
  assert.match(tip, /名前の合う品が 1 つだけ/);
  assert.doesNotMatch(start, /お気に入りにある品は迷わず/);
  assert.match(section('### 3. 品名を商品に決める'), /候補が複数ある.*入れず/);
});

test('追加 0 件でも使える報告にし、候補を勝手に入れず会計前で止まる', () => {
  assert.doesNotMatch(report, /カートに入れました/);
  assert.match(report, /選ばなければ入れません/);
  assert.match(report, /「お会計へ」は押しません/);
});

// 選んだ箇条書きと、全項目に共通する段落の参照先を順に読む。
function stepsFor(label) {
  const lines = section('### 7. 続きの依頼に応える').split('\n');
  const route = lines.filter(line => !line.startsWith('- ') || line.includes('**' + label + '**'));
  assert.ok(route.some(line => line.includes(label)));
  return [...route.join('\n').matchAll(/手順 ([\d・]+)/g)].flatMap(([, refs]) => refs.split('・').map(Number));
}

test('番号で選んだ品も再読・追加・照合・報告を通る', () => {
  assert.deepEqual(stepsFor('番号が返ってきたら'), [2, 4, 5, 6]);
});

test('数量を 4 個から 5 個に変えても連絡の注意を出す', () => {
  assert.deepEqual(stepsFor('数量を変えたい'), [5, 6]);
  const [, threshold] = report.match(/同じ商品が (\d+) 個以上.*3 日前までに担当店舗への連絡/);
  assert.deepEqual([4, 5].map(qty => qty >= Number(threshold)), [false, true]);
});

test('削除で税抜 1,199 円になっても不足を伝える', () => {
  assert.deepEqual(stepsFor('いらない品がある'), [5, 6]);
  const [, min] = check.match(/税抜）が ([\d,]+) 円に届いていなければ.*あといくら足りないか/);
  assert.equal(Number(min.replaceAll(',', '')) - 1199, 1);
});
