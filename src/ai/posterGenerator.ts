import type { AiApiConfig, PosterResult } from '../store/gameStore';
import { PROP_CATALOG, PROP_TYPE_LIST, type PropType } from '../entities/PropCatalog';

export interface PosterBuildInput {
  portraitDataUrl: string;
  levelTitle: string;
  elapsedTime: number;
  falls: number;
  propCounts: Record<PropType, number>;
  eccentricityPeak: number;
  aiConfig: AiApiConfig;
}

interface ArtifactCopy {
  title: string;
  poem: string;
  sealText: string;
  grade: PosterResult['grade'];
}

function generateLocalArtifactCopy(input: PosterBuildInput): ArtifactCopy {
  const c = input.propCounts;
  const total = PROP_TYPE_LIST.reduce((s, k) => s + c[k], 0);

  let title = '松烟素墨独行丸';
  let poem = '一团松烟出端溪，红巾狸奴踏雪驰。\n不沾凡尘清自守，直印白玉留芳姿。';
  let sealText = '清雅奇珍';

  if (c.coin >= 3 && c.bamboo >= 1) {
    title = '万钱拄拐狼牙墨球';
    poem = '通宝叮当缠松烟，横斜竹筹似拐仙。\n满案颠簸惊四座，红巾小猫硬撑天！';
    sealText = '财大气粗';
  } else if (c.coin >= 3) {
    title = '开元压案黄金墨丸';
    poem = '腰缠铜钱重如山，狂风过境亦安然。\n莫道墨团浑身贵，一弹清响破铜关！';
    sealText = '千金压案';
  } else if (c.paper >= 2) {
    title = '御风千鹤凌霄墨宝';
    poem = '折鹤为翼裹松烟，借得博山一缕仙。\n莫笑墨球生双翅，扶摇直上宋书巅！';
    sealText = '乘风狸奴';
  } else if (c.magnet >= 1 && c.celadon >= 1) {
    title = '天青玄磁神行墨珠';
    poem = '汝窑釉润消颠簸，玄磁吸尺稳如梭。\n裁刀影里从容过，书房第一极速猫！';
    sealText = '神行奇物';
  } else if (c.bamboo >= 2) {
    title = '刺猬算筹颠簸怪团';
    poem = '左插算筹右横枝，走似醉汉步难持。\n满桌看官笑弯腰，偏能滚入玉玺池！';
    sealText = '歪打正着';
  } else if (c.cinnabar >= 1) {
    title = '赤泥弹云飞跃墨团';
    poem = '一点朱砂裹玄墨，逢坑便跃势难遮。\n书案虽宽拦不住，红巾跃马凯旋歌！';
    sealText = '丹心跃案';
  } else if (c.celadon >= 2) {
    title = '汝窑冰裂修圆墨宝';
    poem = '天青瓷珠嵌墨心，圆融顺滑胜流金。\n莫问何人手法妙，宋风雅趣最倾心！';
    sealText = '御窑甲品';
  } else if (total >= 4) {
    title = '百宝大杂烩镇案奇团';
    poem = '纸鹤铜钱皆入怀，书房万物滚成堆。\n案灵执笔难定名，且赐奇珍第一魁！';
    sealText = '文房奇珍';
  }

  let grade: PosterResult['grade'] = '甲等';
  if (input.falls === 0 && input.elapsedTime < 45) grade = '甲上';
  else if (total >= 5 || input.eccentricityPeak > 0.72) grade = '奇珍';
  else if (input.falls >= 3) grade = '乙上';

  return { title, poem, sealText, grade };
}

async function tryGenerateApiCopy(input: PosterBuildInput): Promise<ArtifactCopy | null> {
  if (!input.aiConfig.enabled || !input.aiConfig.apiKey.trim()) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const inv = PROP_TYPE_LIST.filter((k) => input.propCounts[k] > 0)
      .map((k) => `${PROP_CATALOG[k].name}x${input.propCounts[k]}`)
      .join('、') || '纯素生墨团';
    const resp = await fetch(input.aiConfig.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${input.aiConfig.apiKey}`,
      },
      body: JSON.stringify({
        model: input.aiConfig.model || 'gpt-4o-mini',
        temperature: 0.85,
        messages: [
          {
            role: 'system',
            content:
              '你是《滚墨惊案》宋代文物鉴定官。请返回严格 JSON：{"title":"8~10字幽默文物名","poem":"两行四句宋风幽默打油诗，用\\n分隔两行","sealText":"4字朱砂印章文","grade":"甲上|甲等|乙上|奇珍"}',
          },
          {
            role: 'user',
            content: `关卡：${input.levelTitle}；附着物：${inv}；耗时：${input.elapsedTime.toFixed(1)}秒；跌落：${input.falls}次；最高偏心率：${Math.round(input.eccentricityPeak * 100)}%。`,
          },
        ],
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) return null;
    const data = await resp.json();
    const raw = data?.choices?.[0]?.message?.content ?? '';
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) return null;
    const obj = JSON.parse(m[0]);
    if (typeof obj.title === 'string' && typeof obj.poem === 'string') {
      return {
        title: obj.title.slice(0, 14),
        poem: obj.poem,
        sealText: String(obj.sealText || '文房奇珍').slice(0, 4),
        grade: (['甲上', '甲等', '乙上', '奇珍'].includes(obj.grade) ? obj.grade : '奇珍') as PosterResult['grade'],
      };
    }
    return null;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Composites the vertical 9:16 《文房奇物志》 Museum Appraisal Poster onto an offscreen 2D Canvas
 * using the Nano Banana Xuan-paper silk scroll background + real offscreen 3D mugshot render
 * of the player's uniquely deformed compound ink ball!
 */
export async function generateArtifactPoster(input: PosterBuildInput): Promise<PosterResult> {
  const copy = (await tryGenerateApiCopy(input)) ?? generateLocalArtifactCopy(input);

  const W = 720;
  const H = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // 1. Draw authentic Song silk-mounted scroll template backdrop (with warm Xuan paper fallback)
  ctx.fillStyle = '#f2ead8';
  ctx.fillRect(0, 0, W, H);
  const bgImg = await loadImage('./textures/poster_scroll_bg.jpg');
  if (bgImg) {
    ctx.drawImage(bgImg, 0, 0, W, H);
  } else {
    // Graceful procedural Song scroll border fallback
    ctx.fillStyle = '#8faeb2';
    ctx.fillRect(0, 0, W, 86);
    ctx.fillRect(0, H - 86, W, 86);
    ctx.strokeStyle = '#3b2c20';
    ctx.lineWidth = 4;
    ctx.strokeRect(42, 112, W - 84, H - 224);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(52, 122, W - 104, H - 244);
  }

  // 2. Composite the real offscreen 3D turntable portrait aligned cleanly with the template medallion
  const cx = W / 2;
  const cy = 620;
  const medR = 198;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, medR, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  // Warm radial ink-wash aura behind the 3D composite ball
  const radGrad = ctx.createRadialGradient(cx, cy - 20, 20, cx, cy, medR);
  radGrad.addColorStop(0, '#fdf7e8');
  radGrad.addColorStop(0.7, '#e8dcc2');
  radGrad.addColorStop(1, '#cfc0a0');
  ctx.fillStyle = radGrad;
  ctx.fillRect(cx - medR, cy - medR, medR * 2, medR * 2);

  const portraitImg = await loadImage(input.portraitDataUrl);
  if (portraitImg) {
    ctx.drawImage(portraitImg, cx - medR, cy - medR, medR * 2, medR * 2);
  }
  ctx.restore();

  // Subtle double ink medallion ring overlay to integrate cleanly
  ctx.strokeStyle = '#2d2620';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, medR + 2, 0, Math.PI * 2);
  ctx.stroke();

  // 3. Top level tag cleanly beneath the template's "文房奇物志" calligraphy & Grade Vermilion Badge
  ctx.fillStyle = '#5a3a28';
  ctx.font = '600 22px "KaiTi", "STKaiti", "Songti SC", serif';
  ctx.textAlign = 'center';
  ctx.fillText(`【${input.levelTitle} · 藏品录】`, cx, 362);

  // Grade badge pill on upper right of medallion
  ctx.save();
  ctx.translate(cx + 166, cy - 150);
  ctx.rotate(0.12);
  ctx.fillStyle = '#c83e2b';
  ctx.beginPath();
  ctx.roundRect(-48, -28, 96, 56, 8);
  ctx.fill();
  ctx.strokeStyle = '#f2ead8';
  ctx.lineWidth = 2;
  ctx.strokeRect(-42, -22, 84, 44);
  ctx.fillStyle = '#f9f2e3';
  ctx.font = 'bold 28px "KaiTi", "STKaiti", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(copy.grade, 0, 2);
  ctx.restore();

  // 4. Artifact Title (赐名)
  ctx.fillStyle = '#1f1914';
  ctx.font = 'bold 36px "KaiTi", "STKaiti", "Songti SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`《${copy.title}》`, cx, 882);

  // Decorative ink hairline divider
  ctx.strokeStyle = 'rgba(90, 58, 40, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(150, 898);
  ctx.lineTo(W - 150, 898);
  ctx.stroke();

  // 5. Humorous Song-style Poem (题跋打油诗)
  ctx.fillStyle = '#3b2b1f';
  ctx.font = '500 23px "KaiTi", "STKaiti", "Songti SC", serif';
  const poemLines = copy.poem.split('\n').slice(0, 4);
  poemLines.forEach((line, idx) => {
    ctx.fillText(line.trim(), cx, 938 + idx * 36);
  });

  // 6. Attached Props & Run Stats Ledger
  const invParts = PROP_TYPE_LIST.filter((k) => input.propCounts[k] > 0).map(
    (k) => `${PROP_CATALOG[k].shortName}×${input.propCounts[k]}`
  );
  const invLine = invParts.length > 0 ? `粘附奇物：${invParts.join(' · ')}` : '粘附奇物：一尘不染素墨团';
  ctx.fillStyle = '#5a3a28';
  ctx.font = '500 19px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.fillText(invLine, cx, 1026);

  const statsLine = `通关用时 ${input.elapsedTime.toFixed(1)}s  |  跌落 ${input.falls} 次  |  最高偏心 ${Math.round(input.eccentricityPeak * 100)}%`;
  ctx.fillStyle = '#6f5542';
  ctx.font = '500 18px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.fillText(statsLine, cx, 1058);

  // 7. Custom Carved Cinnabar Square Seal Stamp (bottom right, complementing template's lower-left stamp)
  const sx = W - 178;
  const sy = 1072;
  const sSize = 80;
  ctx.save();
  ctx.translate(sx + sSize / 2, sy + sSize / 2);
  ctx.rotate(-0.06);
  ctx.fillStyle = 'rgba(200, 62, 43, 0.92)';
  ctx.fillRect(-sSize / 2, -sSize / 2, sSize, sSize);
  ctx.strokeStyle = '#f2ead8';
  ctx.lineWidth = 3;
  ctx.strokeRect(-sSize / 2 + 5, -sSize / 2 + 5, sSize - 10, sSize - 10);
  ctx.fillStyle = '#f9f2e3';
  ctx.font = 'bold 26px "KaiTi", "STKaiti", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const chars = copy.sealText.padEnd(4, '印').slice(0, 4).split('');
  // Traditional right-to-left vertical 2x2 seal layout
  ctx.fillText(chars[0], 15, -15);
  ctx.fillText(chars[1], 15, 16);
  ctx.fillText(chars[2], -15, -15);
  ctx.fillText(chars[3], -15, 16);
  ctx.restore();

  // Footer colophon
  ctx.fillStyle = '#7a6350';
  ctx.font = '500 15px "Songti SC", serif';
  ctx.textAlign = 'center';
  ctx.fillText('《滚墨惊案》Inkroll Desk · 百度 S5 AI 互动内容专项赛', cx, 1172);

  return {
    imageDataUrl: canvas.toDataURL('image/png'),
    title: copy.title,
    poem: copy.poem,
    sealText: copy.sealText,
    grade: copy.grade,
    levelTitle: input.levelTitle,
    elapsedTime: input.elapsedTime,
    falls: input.falls,
    propCounts: { ...input.propCounts },
    eccentricityPeak: input.eccentricityPeak,
  };
}
