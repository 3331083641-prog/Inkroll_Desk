import * as THREE from 'three';
import {
  DEFAULT_ATMOSPHERES,
  type AtmospherePreset,
  type LevelAtmosphereSpec,
  type ProceduralArchetype,
} from '../levels/schema';
import { PROP_CATALOG, type PropType } from '../entities/PropCatalog';

export { DEFAULT_ATMOSPHERES as ATMOSPHERE_PRESETS };

export interface ArchetypeMeta {
  archetype: ProceduralArchetype;
  defaultName: string;
  englishName: string;
  defaultPrimary: string;
  defaultAccent: string;
  basePhysicsType: PropType;
  preferredRole: 'prop' | 'decor' | 'both';
  targetSpan: number;
  keywords: RegExp;
}

export interface ConceptItemPreview {
  name: string;
  archetype: ProceduralArchetype;
  primaryColor: string;
  accentColor: string;
  basePhysicsType?: PropType;
  traitHint?: string;
}

export interface PromptConceptPreview {
  theme: LevelAtmosphereSpec;
  customPropsPreview: ConceptItemPreview[];
  customDecorPreview: ConceptItemPreview[];
  obstacleTags: string[];
  summary: string;
  suggestedTitle: string;
  estimatedObstacles: number;
}

export const ARCHETYPE_CATALOG: Record<ProceduralArchetype, ArchetypeMeta> = {
  sword: {
    archetype: 'sword',
    defaultName: '青铜古剑',
    englishName: 'Bronze Sword',
    defaultPrimary: '#6f8e7c',
    defaultAccent: '#c99b49',
    basePhysicsType: 'coin',
    preferredRole: 'both',
    targetSpan: 0.48,
    keywords: /剑|宝剑|青铜剑|长剑|古剑|侠|武林|江湖|sword|blade|katana/i,
  },
  lantern: {
    archetype: 'lantern',
    defaultName: '宫廷红灯笼',
    englishName: 'Palace Lantern',
    defaultPrimary: '#c9342b',
    defaultAccent: '#e2b254',
    basePhysicsType: 'paper',
    preferredRole: 'both',
    targetSpan: 0.42,
    keywords: /灯笼|红灯|宫灯|花灯|提灯|明灯|夜市|元宵|lantern|lamp/i,
  },
  teacup: {
    archetype: 'teacup',
    defaultName: '青瓷茶盏',
    englishName: 'Celadon Teacup',
    defaultPrimary: '#8fb4ae',
    defaultAccent: '#d6b468',
    basePhysicsType: 'celadon',
    preferredRole: 'prop',
    targetSpan: 0.36,
    keywords: /茶盏|茶杯|茶碗|品茗|点茶|茶馆|茶室|青瓷|teacup|tea/i,
  },
  teapot: {
    archetype: 'teapot',
    defaultName: '紫砂茶壶',
    englishName: 'Zisha Teapot',
    defaultPrimary: '#7c4536',
    defaultAccent: '#c79b5c',
    basePhysicsType: 'celadon',
    preferredRole: 'both',
    targetSpan: 0.40,
    keywords: /茶壶|紫砂|煮茶|酒壶|壶|teapot|kettle/i,
  },
  plum_branch: {
    archetype: 'plum_branch',
    defaultName: '寒梅折枝',
    englishName: 'Plum Blossom Branch',
    defaultPrimary: '#d85772',
    defaultAccent: '#4a3128',
    basePhysicsType: 'cinnabar',
    preferredRole: 'both',
    targetSpan: 0.46,
    keywords: /梅|寒梅|红梅|腊梅|梅花|樱花|桃花|折枝|plum|blossom/i,
  },
  lotus: {
    archetype: 'lotus',
    defaultName: '青莲荷花',
    englishName: 'Lotus Flower',
    defaultPrimary: '#e89aa8',
    defaultAccent: '#588a68',
    basePhysicsType: 'paper',
    preferredRole: 'both',
    targetSpan: 0.42,
    keywords: /荷花|莲花|青莲|荷叶|荷塘|池塘|水乡|lotus|lily/i,
  },
  bamboo_grove: {
    archetype: 'bamboo_grove',
    defaultName: '翠竹簇',
    englishName: 'Bamboo Grove',
    defaultPrimary: '#5e8c61',
    defaultAccent: '#9cc07c',
    basePhysicsType: 'bamboo',
    preferredRole: 'decor',
    targetSpan: 0.48,
    keywords: /竹林|翠竹|修竹|竹子|青竹|竹海|bamboo/i,
  },
  chess_piece: {
    archetype: 'chess_piece',
    defaultName: '宋韵棋子',
    englishName: 'Scholar Chess Piece',
    defaultPrimary: '#eadec8',
    defaultAccent: '#b8392e',
    basePhysicsType: 'celadon',
    preferredRole: 'prop',
    targetSpan: 0.36,
    keywords: /棋子|围棋|象棋|棋局|博弈|黑白子|chess|go\b/i,
  },
  abacus: {
    archetype: 'abacus',
    defaultName: '红木算盘',
    englishName: 'Rosewood Abacus',
    defaultPrimary: '#6d3124',
    defaultAccent: '#d6a44e',
    basePhysicsType: 'coin',
    preferredRole: 'both',
    targetSpan: 0.42,
    keywords: /算盘|账房|商铺|钱庄|掌柜|珠算|abacus/i,
  },
  guqin: {
    archetype: 'guqin',
    defaultName: '七弦古琴',
    englishName: 'Seven-String Guqin',
    defaultPrimary: '#3e231c',
    defaultAccent: '#d8b264',
    basePhysicsType: 'bamboo',
    preferredRole: 'both',
    targetSpan: 0.50,
    keywords: /古琴|七弦琴|琴|瑶琴|琵琶|古筝|乐器|弦音|guqin|lute|harp/i,
  },
  folding_fan: {
    archetype: 'folding_fan',
    defaultName: '水墨折扇',
    englishName: 'Ink Folding Fan',
    defaultPrimary: '#f2e8d2',
    defaultAccent: '#3d332c',
    basePhysicsType: 'paper',
    preferredRole: 'prop',
    targetSpan: 0.44,
    keywords: /折扇|扇子|团扇|纸扇|羽扇|清风|fan/i,
  },
  windmill: {
    archetype: 'windmill',
    defaultName: '竹木风车',
    englishName: 'Bamboo Windmill',
    defaultPrimary: '#e8d8b5',
    defaultAccent: '#c44536',
    basePhysicsType: 'paper',
    preferredRole: 'both',
    targetSpan: 0.46,
    keywords: /风车|纸风车|旋风|风轮|windmill|pinwheel/i,
  },
  bagua_disc: {
    archetype: 'bagua_disc',
    defaultName: '八卦罗盘',
    englishName: 'Bagua Compass',
    defaultPrimary: '#3b2b22',
    defaultAccent: '#d9ae57',
    basePhysicsType: 'magnet',
    preferredRole: 'both',
    targetSpan: 0.40,
    keywords: /八卦|罗盘|太极|道观|符箓|玄学|阵法|奇门|bagua|compass|taiji/i,
  },
  gold_ingot: {
    archetype: 'gold_ingot',
    defaultName: '金元宝',
    englishName: 'Gold Sycee Ingot',
    defaultPrimary: '#e3b448',
    defaultAccent: '#f9df8b',
    basePhysicsType: 'coin',
    preferredRole: 'prop',
    targetSpan: 0.38,
    keywords: /元宝|金元宝|银元宝|白玉元宝|财宝|宝库|黄金|金砖|聚宝|ingot|gold|treasure/i,
  },
  jade_pendant: {
    archetype: 'jade_pendant',
    defaultName: '白玉平安扣',
    englishName: 'Jade Bi Pendant',
    defaultPrimary: '#d8e7de',
    defaultAccent: '#c93f32',
    basePhysicsType: 'celadon',
    preferredRole: 'prop',
    targetSpan: 0.38,
    keywords: /玉佩|平安扣|白玉|美玉|翡翠|玉璧|玉镯|翠玉|jade|pendant/i,
  },
  pastry_cake: {
    archetype: 'pastry_cake',
    defaultName: '桂花糕',
    englishName: 'Osmanthus Pastry',
    defaultPrimary: '#f1deb4',
    defaultAccent: '#e2a33a',
    basePhysicsType: 'cinnabar',
    preferredRole: 'prop',
    targetSpan: 0.38,
    keywords: /桂花糕|点心|甜品|糕点|月饼|茶点|绿豆糕|甜点|蛋糕|美食|pastry|cake|dessert|sweet/i,
  },
  cheese_wheel: {
    archetype: 'cheese_wheel',
    defaultName: '奶酪轮',
    englishName: 'Artisan Cheese Wheel',
    defaultPrimary: '#f2c144',
    defaultAccent: '#d48b22',
    basePhysicsType: 'cinnabar',
    preferredRole: 'prop',
    targetSpan: 0.38,
    keywords: /奶酪|芝士|起司|乳酪|奶酪轮|cheese/i,
  },
  candied_haw: {
    archetype: 'candied_haw',
    defaultName: '冰糖葫芦',
    englishName: 'Candied Hawthorn Skewer',
    defaultPrimary: '#cf2a27',
    defaultAccent: '#e7c98f',
    basePhysicsType: 'cinnabar',
    preferredRole: 'prop',
    targetSpan: 0.48,
    keywords: /冰糖葫芦|糖葫芦|山楂|糖画|庙会|集市|小吃|hawthorn|tanghulu|candy/i,
  },
  ice_crystal: {
    archetype: 'ice_crystal',
    defaultName: '玄冰晶柱',
    englishName: 'Frost Ice Crystal',
    defaultPrimary: '#9ad8f0',
    defaultAccent: '#e8f8ff',
    basePhysicsType: 'magnet',
    preferredRole: 'both',
    targetSpan: 0.44,
    keywords: /玄冰|冰晶|冰雪|寒冰|冰雕|冰宫|雪花|霜雪|冰柱|凛冬|ice|frost|crystal|snow/i,
  },
  pagoda: {
    archetype: 'pagoda',
    defaultName: '微缩宝塔',
    englishName: 'Miniature Pagoda',
    defaultPrimary: '#a67b56',
    defaultAccent: '#5f8a82',
    basePhysicsType: 'coin',
    preferredRole: 'decor',
    targetSpan: 0.48,
    keywords: /宝塔|古塔|佛塔|塔|雷峰塔|禅院|古寺|pagoda|tower/i,
  },
  pavilion: {
    archetype: 'pavilion',
    defaultName: '飞檐凉亭',
    englishName: 'Eaves Pavilion',
    defaultPrimary: '#a3362c',
    defaultAccent: '#46585c',
    basePhysicsType: 'bamboo',
    preferredRole: 'decor',
    targetSpan: 0.46,
    keywords: /凉亭|亭子|飞檐|御花园|园林|水榭|轩阁|楼阁|pavilion|gazebo/i,
  },
  arch_gate: {
    archetype: 'arch_gate',
    defaultName: '木雕牌坊',
    englishName: 'Carved Archway',
    defaultPrimary: '#7d3a2c',
    defaultAccent: '#d8ad56',
    basePhysicsType: 'bamboo',
    preferredRole: 'decor',
    targetSpan: 0.48,
    keywords: /牌坊|山门|城门|古桥|宫门|大门|拱门|长安|御街|arch|gate|torii/i,
  },
  taihu_rock: {
    archetype: 'taihu_rock',
    defaultName: '太湖假山石',
    englishName: 'Taihu Scholar Rock',
    defaultPrimary: '#8a8d86',
    defaultAccent: '#5a3a28',
    basePhysicsType: 'coin',
    preferredRole: 'decor',
    targetSpan: 0.44,
    keywords: /太湖石|假山|怪石|奇石|山石|园林|岩|石峰|rock|stone|garden/i,
  },
  koi_fish: {
    archetype: 'koi_fish',
    defaultName: '锦鲤摆件',
    englishName: 'Koi Carp Figurine',
    defaultPrimary: '#e4582e',
    defaultAccent: '#f7f1e3',
    basePhysicsType: 'cinnabar',
    preferredRole: 'both',
    targetSpan: 0.44,
    keywords: /锦鲤|鲤鱼|金鱼|鱼|跃龙门|游鱼|koi|fish|carp/i,
  },
  scroll_painting: {
    archetype: 'scroll_painting',
    defaultName: '展开画卷',
    englishName: 'Unrolled Painting Scroll',
    defaultPrimary: '#efe4ca',
    defaultAccent: '#6f8f89',
    basePhysicsType: 'paper',
    preferredRole: 'both',
    targetSpan: 0.46,
    keywords: /画卷|卷轴|山水画|千里江山|书法|墨宝|诗画|scroll|painting/i,
  },
  book_tower: {
    archetype: 'book_tower',
    defaultName: '线装书塔',
    englishName: 'Stitched Book Stack',
    defaultPrimary: '#365470',
    defaultAccent: '#efe4cc',
    basePhysicsType: 'bamboo',
    preferredRole: 'decor',
    targetSpan: 0.44,
    keywords: /书塔|古籍|书山|线装书|书院|藏书|书房|御书房|书斋|book|library|study/i,
  },
  war_drum: {
    archetype: 'war_drum',
    defaultName: '朱漆战鼓',
    englishName: 'Lacquer War Drum',
    defaultPrimary: '#b52f28',
    defaultAccent: '#e6d5b2',
    basePhysicsType: 'coin',
    preferredRole: 'decor',
    targetSpan: 0.44,
    keywords: /战鼓|大鼓|锣鼓|沙场|将军|边塞|点将|军营|drum|war/i,
  },
  bronze_ding: {
    archetype: 'bronze_ding',
    defaultName: '青铜方鼎',
    englishName: 'Ritual Bronze Ding',
    defaultPrimary: '#5f7d6e',
    defaultAccent: '#b58d4c',
    basePhysicsType: 'coin',
    preferredRole: 'decor',
    targetSpan: 0.44,
    keywords: /方鼎|青铜鼎|宝鼎|青铜|礼器|朝堂|宗庙|大殿|金殿|ding|cauldron|bronze/i,
  },
  cloud_totem: {
    archetype: 'cloud_totem',
    defaultName: '祥云瑞兽雕',
    englishName: 'Auspicious Cloud Totem',
    defaultPrimary: '#d5a858',
    defaultAccent: '#b83c32',
    basePhysicsType: 'paper',
    preferredRole: 'decor',
    targetSpan: 0.44,
    keywords: /祥云|瑞兽|龙|麒麟|凤凰|仙境|天宫|云海|神兽|cloud|dragon|totem|phoenix/i,
  },
  star_orb: {
    archetype: 'star_orb',
    defaultName: '星象浑天仪',
    englishName: 'Armillary Star Sphere',
    defaultPrimary: '#cca04c',
    defaultAccent: '#2b426b',
    basePhysicsType: 'magnet',
    preferredRole: 'both',
    targetSpan: 0.44,
    keywords: /星象|浑天仪|星空|星辰|天文|观星|银河|宇宙|星轨|star|astrolabe|orb|cosmos/i,
  },
  bonsai_pine: {
    archetype: 'bonsai_pine',
    defaultName: '迎客松盆景',
    englishName: 'Greeting Pine Bonsai',
    defaultPrimary: '#3f6e49',
    defaultAccent: '#7d9e9b',
    basePhysicsType: 'bamboo',
    preferredRole: 'decor',
    targetSpan: 0.46,
    keywords: /盆景|迎客松|青松|松树|苍松|古松|松柏|bonsai|pine/i,
  },
  generic_curio: {
    archetype: 'generic_curio',
    defaultName: '宋韵奇珍',
    englishName: 'Song Curio Sculpture',
    defaultPrimary: '#8ca99f',
    defaultAccent: '#d6a953',
    basePhysicsType: 'celadon',
    preferredRole: 'both',
    targetSpan: 0.40,
    keywords: /奇珍|文玩|古董|宝物|摆件|curio|relic/i,
  },
};

interface ColorModifier {
  regex: RegExp;
  primary: string;
  accent?: string;
}

const COLOR_MODIFIERS: ColorModifier[] = [
  { regex: /白玉|羊脂|洁白|素白|雪白|white|ivory/, primary: '#e7eae2', accent: '#c9a66b' },
  { regex: /青铜|古铜|铜绿|bronze/, primary: '#638070', accent: '#bf9448' },
  { regex: /黄金|鎏金|纯金|金色|金黄|gold|golden/, primary: '#e4b749', accent: '#fff0ad' },
  { regex: /朱砂|绯红|赤红|大红|红漆|猩红|red|crimson|vermilion/, primary: '#c9362b', accent: '#e7be62' },
  { regex: /翡翠|碧绿|翠绿|青绿|jade|emerald|green/, primary: '#4f9468', accent: '#cfe4c8' },
  { regex: /天青|青瓷|粉青|celadon|teal/, primary: '#83ada8', accent: '#d9c088' },
  { regex: /玄黑|墨黑|乌木|黑曜|obsidian|black|ink/, primary: '#2b2d34', accent: '#c99b4f' },
  { regex: /紫金|紫檀|幽紫|紫砂|purple|violet/, primary: '#6f4264', accent: '#deb564' },
  { regex: /湛蓝|星蓝|琉璃蓝|青花|blue|azure|sapphire/, primary: '#396296', accent: '#e5e9f0' },
  { regex: /玄冰|冰晶|冰蓝|霜蓝|ice|frost|cyan/, primary: '#95d6ee', accent: '#eefaff' },
  { regex: /粉红|桃花粉|樱粉|pink|rose/, primary: '#e896aa', accent: '#f6dfbe' },
  { regex: /琥珀|蜜糖|焦糖|amber|honey|orange/, primary: '#d98632', accent: '#f7d894' },
];

function shadeHex(hex: string, factor: number): THREE.Color {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  hsl.l = Math.max(0.05, Math.min(0.95, hsl.l * factor));
  return new THREE.Color().setHSL(hsl.h, hsl.s, hsl.l);
}

interface PaletteKit {
  primary: (roughness?: number, metalness?: number, emissiveIntensity?: number) => THREE.MeshStandardMaterial;
  accent: (roughness?: number, metalness?: number, emissiveIntensity?: number) => THREE.MeshStandardMaterial;
  dark: (roughness?: number, metalness?: number) => THREE.MeshStandardMaterial;
  light: (roughness?: number, metalness?: number) => THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  ink: THREE.MeshStandardMaterial;
}

function makePalette(primaryColor: string, accentColor: string): PaletteKit {
  const pCol = new THREE.Color(primaryColor || '#8aa8a0');
  const aCol = new THREE.Color(accentColor || '#d4a650');
  const darkCol = shadeHex(primaryColor || '#8aa8a0', 0.42);
  const lightCol = shadeHex(primaryColor || '#8aa8a0', 1.38);

  return {
    primary: (roughness = 0.42, metalness = 0.12, emissiveIntensity = 0) =>
      new THREE.MeshStandardMaterial({
        color: pCol,
        roughness,
        metalness,
        emissive: emissiveIntensity > 0 ? pCol : new THREE.Color(0x000000),
        emissiveIntensity,
      }),
    accent: (roughness = 0.36, metalness = 0.25, emissiveIntensity = 0) =>
      new THREE.MeshStandardMaterial({
        color: aCol,
        roughness,
        metalness,
        emissive: emissiveIntensity > 0 ? aCol : new THREE.Color(0x000000),
        emissiveIntensity,
      }),
    dark: (roughness = 0.48, metalness = 0.08) =>
      new THREE.MeshStandardMaterial({ color: darkCol, roughness, metalness }),
    light: (roughness = 0.38, metalness = 0.06) =>
      new THREE.MeshStandardMaterial({ color: lightCol, roughness, metalness }),
    wood: new THREE.MeshStandardMaterial({ color: 0x4b281c, roughness: 0.44, metalness: 0.06 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xd4a64c, roughness: 0.24, metalness: 0.84 }),
    ink: new THREE.MeshStandardMaterial({ color: 0x1d1e24, roughness: 0.32, metalness: 0.12 }),
  };
}

function buildArchetypeGeometry(archetype: ProceduralArchetype, pal: PaletteKit): THREE.Group {
  const g = new THREE.Group();

  switch (archetype) {
    case 'sword': {
      // Tapered double-edged bronze sword with central ridge, cloud guard, ribbed grip, pommel & tassel
      const bladeMat = pal.primary(0.24, 0.78);
      const guardMat = pal.accent(0.26, 0.85);
      const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.095, 0.82, 4), bladeMat);
      blade.scale.set(1.0, 1.0, 0.28);
      blade.position.y = 0.24;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 4), bladeMat);
      tip.scale.set(1.0, 1.0, 0.28);
      tip.position.y = 0.72;
      const spine = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.78, 0.044), pal.gold);
      spine.position.y = 0.22;
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.065, 0.095), guardMat);
      guard.position.y = -0.17;
      for (const sx of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.018, 8, 14), guardMat);
        wing.position.set(sx * 0.15, -0.15, 0);
        g.add(wing);
      }
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.26, 12), pal.wood);
      grip.position.y = -0.33;
      for (let i = 0; i < 4; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.041, 0.008, 6, 14), pal.gold);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = -0.24 - i * 0.055;
        g.add(ring);
      }
      const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.05, 16), guardMat);
      pommel.position.y = -0.48;
      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.14, 10), new THREE.MeshStandardMaterial({ color: 0xc8352a, roughness: 0.7 }));
      tassel.position.set(0.03, -0.58, 0);
      tassel.rotation.z = 0.18;
      g.add(blade, tip, spine, guard, grip, pommel, tassel);
      g.rotation.z = -0.48;
      break;
    }

    case 'lantern': {
      // Ribbed palace silk lantern with glowing core, rosewood crowns & red tassel
      const pts: THREE.Vector2[] = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const ang = (t - 0.5) * Math.PI;
        pts.push(new THREE.Vector2(0.14 + Math.cos(ang) * 0.22, Math.sin(ang) * 0.28));
      }
      const globe = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), pal.primary(0.45, 0.04, 0.35));
      g.add(globe);
      const ribMat = pal.wood;
      for (let i = 0; i < 8; i++) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.012, 6, 20), ribMat);
        rib.scale.set(1.26, 1.0, 1.0);
        rib.rotation.y = (i / 8) * Math.PI;
        g.add(rib);
      }
      const crownMat = pal.accent(0.28, 0.72);
      const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.07, 6), crownMat);
      topCap.position.y = 0.29;
      const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.16, 0.06, 6), crownMat);
      botCap.position.y = -0.29;
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 8, 14), pal.gold);
      hook.position.y = 0.37;
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), pal.accent(0.3, 0.6));
      knot.position.y = -0.35;
      const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.052, 0.22, 10), pal.primary(0.65, 0.02));
      tassel.position.y = -0.49;
      g.add(topCap, botCap, hook, knot, tassel);
      break;
    }

    case 'teacup': {
      // Flared Song Ru-ware celadon teacup with gold rim, amber tea & rosewood saucer
      const cupPts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.14, 0.0),
        new THREE.Vector2(0.15, 0.05),
        new THREE.Vector2(0.24, 0.14),
        new THREE.Vector2(0.30, 0.28),
        new THREE.Vector2(0.32, 0.34),
        new THREE.Vector2(0.29, 0.34),
        new THREE.Vector2(0.26, 0.22),
        new THREE.Vector2(0.17, 0.09),
        new THREE.Vector2(0.0, 0.07),
      ];
      const cup = new THREE.Mesh(new THREE.LatheGeometry(cupPts, 24), pal.primary(0.14, 0.12));
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.014, 8, 24), pal.accent(0.22, 0.8));
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.34;
      const tea = new THREE.Mesh(
        new THREE.CylinderGeometry(0.265, 0.24, 0.02, 20),
        new THREE.MeshStandardMaterial({ color: 0xb57b2a, roughness: 0.08, metalness: 0.15 })
      );
      tea.position.y = 0.26;
      const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.28, 0.045, 22), pal.wood);
      saucer.position.y = -0.025;
      g.add(cup, rim, tea, saucer);
      break;
    }

    case 'teapot': {
      // Zisha pear-bellied clay teapot with S-spout, ear handle & beaded lid
      const potPts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.18, 0.0),
        new THREE.Vector2(0.28, 0.08),
        new THREE.Vector2(0.31, 0.20),
        new THREE.Vector2(0.26, 0.32),
        new THREE.Vector2(0.16, 0.38),
        new THREE.Vector2(0.17, 0.41),
      ];
      const clayMat = pal.primary(0.56, 0.06);
      const body = new THREE.Mesh(new THREE.LatheGeometry(potPts, 24), clayMat);
      const lid = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), clayMat);
      lid.position.y = 0.35;
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), pal.accent(0.25, 0.7));
      knob.position.y = 0.50;
      const spoutCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.24, 0.16, 0),
        new THREE.Vector3(0.38, 0.22, 0),
        new THREE.Vector3(0.45, 0.36, 0),
        new THREE.Vector3(0.50, 0.40, 0),
      ]);
      const spout = new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 14, 0.036, 10, false), clayMat);
      const handleCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.22, 0.32, 0),
        new THREE.Vector3(-0.43, 0.34, 0),
        new THREE.Vector3(-0.45, 0.18, 0),
        new THREE.Vector3(-0.26, 0.11, 0),
      ]);
      const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 14, 0.032, 10, false), clayMat);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.014, 8, 20), pal.accent(0.26, 0.8));
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.39;
      g.add(body, lid, knob, spout, handle, band);
      break;
    }

    case 'plum_branch': {
      // Gnarled calligraphic plum branch dotted with 5-petal blossoms & golden stamens
      const barkMat = pal.accent(0.76, 0.04);
      const mainCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.44, -0.22, 0.02),
        new THREE.Vector3(-0.14, -0.06, -0.03),
        new THREE.Vector3(0.16, 0.08, 0.04),
        new THREE.Vector3(0.45, 0.26, -0.02),
      ]);
      const subCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.06, -0.02, -0.02),
        new THREE.Vector3(0.06, 0.22, 0.08),
        new THREE.Vector3(0.22, 0.36, 0.05),
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(mainCurve, 16, 0.032, 8, false), barkMat));
      g.add(new THREE.Mesh(new THREE.TubeGeometry(subCurve, 12, 0.022, 8, false), barkMat));

      const petalMat = pal.primary(0.48, 0.04);
      const flowerPositions: [number, number, number, number][] = [
        [-0.24, -0.04, 0.05, 0.85],
        [-0.02, 0.08, -0.06, 1.0],
        [0.14, 0.26, 0.09, 0.92],
        [0.24, 0.14, 0.08, 1.05],
        [0.36, 0.25, -0.05, 0.88],
        [0.05, 0.28, 0.11, 0.78],
      ];
      for (const [fx, fy, fz, fs] of flowerPositions) {
        const flower = new THREE.Group();
        flower.position.set(fx, fy, fz);
        flower.scale.setScalar(fs);
        flower.rotation.set(fx * 1.4, fy * 1.8, fz * 2.1);
        for (let p = 0; p < 5; p++) {
          const ang = (p / 5) * Math.PI * 2;
          const petal = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), petalMat);
          petal.scale.set(1.0, 0.42, 1.25);
          petal.position.set(Math.cos(ang) * 0.052, 0, Math.sin(ang) * 0.052);
          flower.add(petal);
        }
        const stamen = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), pal.gold);
        stamen.position.y = 0.018;
        flower.add(stamen);
        g.add(flower);
      }
      break;
    }

    case 'lotus': {
      // Broad celadon lotus leaf pad + double-ring blooming pink/ivory petals + golden seed pod
      const leafMat = pal.accent(0.55, 0.04);
      const petalMat = pal.primary(0.38, 0.06);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 0.032, 18, 1, false, 0.2, Math.PI * 1.88), leafMat);
      pad.position.y = -0.08;
      g.add(pad);
      // Outer petals (8)
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), petalMat);
        p.scale.set(0.55, 0.36, 1.45);
        p.position.set(Math.cos(ang) * 0.19, 0.01, Math.sin(ang) * 0.19);
        p.rotation.y = -ang + Math.PI / 2;
        p.rotation.x = -0.35;
        g.add(p);
      }
      // Inner upright petals (6)
      const innerMat = pal.light(0.34, 0.06);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + 0.3;
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), innerMat);
        p.scale.set(0.52, 0.34, 1.35);
        p.position.set(Math.cos(ang) * 0.11, 0.09, Math.sin(ang) * 0.11);
        p.rotation.y = -ang + Math.PI / 2;
        p.rotation.x = -0.82;
        g.add(p);
      }
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.055, 0.11, 12), pal.gold);
      pod.position.y = 0.07;
      g.add(pod);
      break;
    }

    case 'bamboo_grove': {
      // Three segmented bamboo culms with internode rings, leaf sprays & mossy plinth
      const culmMat = pal.primary(0.36, 0.06);
      const leafMat = pal.accent(0.52, 0.04);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.08, 12), pal.dark(0.75, 0.04));
      base.position.y = -0.38;
      g.add(base);
      const stalks: [number, number, number, number][] = [
        [-0.08, 0.0, 0.86, 0.042],
        [0.09, 0.05, 0.72, 0.036],
        [0.01, -0.09, 0.62, 0.032],
      ];
      for (const [sx, sz, h, r] of stalks) {
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.86, r, h, 10), culmMat);
        stalk.position.set(sx, -0.34 + h * 0.5, sz);
        g.add(stalk);
        for (let n = 1; n <= 3; n++) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.04, r * 0.22, 6, 12), pal.light(0.4, 0.05));
          ring.rotation.x = Math.PI / 2;
          ring.position.set(sx, -0.34 + (h * n) / 4, sz);
          g.add(ring);
        }
        // Bamboo leaves near top
        for (let lf = 0; lf < 3; lf++) {
          const ang = lf * 2.1 + sx * 8;
          const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.24, 4), leafMat);
          leaf.scale.set(1.0, 1.0, 0.22);
          leaf.position.set(sx + Math.cos(ang) * 0.09, -0.34 + h * 0.82 + lf * 0.04, sz + Math.sin(ang) * 0.09);
          leaf.rotation.set(0.65, ang, -0.85);
          g.add(leaf);
        }
      }
      break;
    }

    case 'chess_piece': {
      // Turned Song Xiangqi/Go piece with beveled rim, recessed face & carved seal-emblem
      const discPts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.32, 0.0),
        new THREE.Vector2(0.36, 0.04),
        new THREE.Vector2(0.36, 0.14),
        new THREE.Vector2(0.32, 0.18),
        new THREE.Vector2(0.26, 0.18),
        new THREE.Vector2(0.24, 0.16),
        new THREE.Vector2(0.0, 0.16),
      ];
      const body = new THREE.Mesh(new THREE.LatheGeometry(discPts, 28), pal.primary(0.26, 0.08));
      const borderRing = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.016, 8, 28), pal.accent(0.35, 0.2));
      borderRing.rotation.x = Math.PI / 2;
      borderRing.position.y = 0.175;
      // Carved scholar seal motif in center
      const barH = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.045), pal.accent(0.35, 0.2));
      barH.position.y = 0.172;
      const barV = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.025, 0.22), pal.accent(0.35, 0.2));
      barV.position.y = 0.172;
      const centerDot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.026, 0.11), pal.accent(0.35, 0.2));
      centerDot.rotation.y = Math.PI / 4;
      centerDot.position.y = 0.172;
      g.add(body, borderRing, barH, barV, centerDot);
      break;
    }

    case 'abacus': {
      // Rosewood Chinese abacus with brass rods and upper/lower diamond counting beads
      const frameMat = pal.primary(0.38, 0.08);
      const beadMat = pal.accent(0.28, 0.35);
      const w = 0.68;
      const h = 0.44;
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.048, 0.075), frameMat);
      topRail.position.y = h * 0.5;
      const botRail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.048, 0.075), frameMat);
      botRail.position.y = -h * 0.5;
      const midRail = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.038, 0.068), frameMat);
      midRail.position.y = 0.06;
      const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.048, h + 0.048, 0.075), frameMat);
      leftRail.position.x = -w * 0.5;
      const rightRail = new THREE.Mesh(new THREE.BoxGeometry(0.048, h + 0.048, 0.075), frameMat);
      rightRail.position.x = w * 0.5;
      g.add(topRail, botRail, midRail, leftRail, rightRail);

      const beadGeo = new THREE.CylinderGeometry(0.012, 0.042, 0.036, 10);
      for (let col = 0; col < 5; col++) {
        const rx = -0.22 + col * 0.11;
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, h, 8), pal.gold);
        rod.position.x = rx;
        g.add(rod);
        // Upper deck bead
        const upperY = col % 2 === 0 ? 0.11 : 0.16;
        const ub = new THREE.Mesh(beadGeo, beadMat);
        ub.position.set(rx, upperY, 0);
        g.add(ub);
        // Lower deck 3 beads
        for (let b = 0; b < 3; b++) {
          const lb = new THREE.Mesh(beadGeo, beadMat);
          lb.position.set(rx, -0.17 + b * 0.042 + (col % 2 === 1 && b === 2 ? 0.04 : 0), 0);
          g.add(lb);
        }
      }
      break;
    }

    case 'guqin': {
      // Lacquered 7-string Guqin with contoured soundboard, bridge, 7 strings & 13 golden hui dots
      const bodyMat = pal.primary(0.22, 0.14);
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.055, 0.22), bodyMat);
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.052, 0.16), bodyMat);
      neck.position.x = 0.42;
      const headCurve = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.055, 16), bodyMat);
      headCurve.position.x = -0.45;
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.035, 0.20), pal.accent(0.24, 0.72));
      bridge.position.set(-0.38, 0.04, 0);
      g.add(board, neck, headCurve, bridge);
      for (let s = 0; s < 7; s++) {
        const sz = -0.066 + s * 0.022;
        const str = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.90, 6), pal.gold);
        str.rotation.z = Math.PI / 2;
        str.position.set(0.06, 0.045, sz);
        g.add(str);
      }
      for (let h = 0; h < 7; h++) {
        const stud = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), pal.gold);
        stud.position.set(-0.30 + h * 0.11, 0.032, 0.09);
        g.add(stud);
      }
      for (const fx of [-0.26, 0.28]) {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.04, 8), pal.gold);
        foot.position.set(fx, -0.042, 0);
        g.add(foot);
      }
      break;
    }

    case 'folding_fan': {
      // Pleated 11-rib Song ink folding fan with painted mountain band & bamboo guards
      const paperMat = pal.primary(0.74, 0.02);
      const ribMat = pal.accent(0.45, 0.08);
      const spread = Math.PI * 0.78;
      const panels = 10;
      for (let i = 0; i < panels; i++) {
        const a0 = -spread * 0.5 + (i / panels) * spread;
        const aMid = a0 + spread / (panels * 2);
        const pleat = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.26, 0.012), i % 3 === 1 ? pal.light(0.7, 0.02) : paperMat);
        pleat.position.set(Math.sin(aMid) * 0.30, Math.cos(aMid) * 0.30 - 0.16, (i % 2 === 0 ? 1 : -1) * 0.012);
        pleat.rotation.z = -aMid;
        pleat.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.22;
        g.add(pleat);
        // Bamboo rib
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.42, 0.014), ribMat);
        rib.position.set(Math.sin(a0) * 0.21, Math.cos(a0) * 0.21 - 0.16, 0);
        rib.rotation.z = -a0;
        g.add(rib);
      }
      // Outer guard stick
      const endRib = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.45, 0.022), ribMat);
      endRib.position.set(Math.sin(spread * 0.5) * 0.21, Math.cos(spread * 0.5) * 0.21 - 0.16, 0);
      endRib.rotation.z = -spread * 0.5;
      const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.045, 12), pal.gold);
      pivot.rotation.x = Math.PI / 2;
      pivot.position.set(0, -0.16, 0);
      g.add(endRib, pivot);
      break;
    }

    case 'windmill': {
      // Turned bamboo shaft + 4 slatted Xuan-paper pinwheel sails with vermilion hub
      const sailMat = pal.primary(0.66, 0.03);
      const accentMat = pal.accent(0.45, 0.08);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.038, 0.64, 10), pal.wood);
      pole.position.set(0, -0.18, -0.05);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.06, 12), pal.wood);
      base.position.set(0, -0.50, -0.05);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 8), accentMat);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(0, 0.12, 0.02);
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), pal.gold);
      stud.position.set(0, 0.12, 0.065);
      g.add(pole, base, hub, stud);
      for (let i = 0; i < 4; i++) {
        const arm = new THREE.Group();
        arm.position.set(0, 0.12, 0.02);
        arm.rotation.z = (i * Math.PI) / 2 + 0.35;
        const spar = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.34, 0.024), pal.wood);
        spar.position.y = 0.18;
        const sail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.014), sailMat);
        sail.position.set(0.07, 0.22, 0.008);
        sail.rotation.y = 0.28;
        const tip = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.05, 0.016), accentMat);
        tip.position.set(0.07, 0.32, 0.012);
        tip.rotation.y = 0.28;
        arm.add(spar, sail, tip);
        g.add(arm);
      }
      break;
    }

    case 'bagua_disc': {
      // Octagonal Fengshui Bagua Luopan with Yin-Yang dome, 8 trigrams & brass needle
      const discMat = pal.primary(0.36, 0.14);
      const brassMat = pal.accent(0.24, 0.84);
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.08, 8), discMat);
      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.016, 8, 24), brassMat);
      ring1.rotation.x = Math.PI / 2;
      ring1.position.y = 0.045;
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.014, 8, 24), brassMat);
      ring2.rotation.x = Math.PI / 2;
      ring2.position.y = 0.048;
      // Yin-Yang halves
      const yangHalf = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.032, 16, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.28 }));
      yangHalf.position.y = 0.042;
      const yinHalf = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.032, 16, 1, false, Math.PI, Math.PI), pal.ink);
      yinHalf.position.y = 0.042;
      const needle = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.24, 4), new THREE.MeshStandardMaterial({ color: 0xc9352a, roughness: 0.3, metalness: 0.5 }));
      needle.rotation.z = -Math.PI / 2;
      needle.position.set(0.04, 0.072, 0);
      g.add(plate, ring1, ring2, yangHalf, yinHalf, needle);
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const trigram = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.02, 0.05), brassMat);
        trigram.position.set(Math.cos(ang) * 0.26, 0.048, Math.sin(ang) * 0.26);
        trigram.rotation.y = -ang + Math.PI / 2;
        g.add(trigram);
      }
      break;
    }

    case 'gold_ingot': {
      // Classic boat-shaped Yuanbao sycee with curved upturned wings & gleaming central dome
      const goldMat = pal.primary(0.20, 0.86);
      const gleamMat = pal.accent(0.16, 0.90);
      const boatPts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.18, 0.0),
        new THREE.Vector2(0.28, 0.06),
        new THREE.Vector2(0.36, 0.18),
        new THREE.Vector2(0.32, 0.20),
        new THREE.Vector2(0.24, 0.11),
        new THREE.Vector2(0.0, 0.09),
      ];
      const boat = new THREE.Mesh(new THREE.LatheGeometry(boatPts, 24), goldMat);
      boat.scale.set(1.25, 1.0, 0.76);
      // Upturned crescent tips
      for (const sx of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), goldMat);
        ear.scale.set(0.85, 1.15, 0.95);
        ear.position.set(sx * 0.34, 0.19, 0);
        g.add(ear);
      }
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.165, 18, 14), gleamMat);
      belly.scale.set(1.18, 0.88, 0.82);
      belly.position.y = 0.19;
      g.add(boat, belly);
      break;
    }

    case 'jade_pendant': {
      // Smooth Ping'an-kou jade Bi disc with inner gold collar & crimson Chinese knot tassel
      const jadeMat = pal.primary(0.14, 0.08, 0.06);
      const cordMat = pal.accent(0.55, 0.05);
      const bi = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.105, 16, 32), jadeMat);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 10, 24), pal.gold);
      const topBead = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), cordMat);
      topBead.position.y = 0.36;
      const knot = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 8, 14), cordMat);
      knot.position.y = 0.44;
      const botBead = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), pal.gold);
      botBead.position.y = -0.35;
      const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 10), cordMat);
      tassel.position.y = -0.46;
      g.add(bi, collar, topBead, knot, botBead, tassel);
      break;
    }

    case 'pastry_cake': {
      // Layered Song Osmanthus pastry squares on a celadon dish garnished with golden petals
      const dish = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.045, 0.60), new THREE.MeshStandardMaterial({ color: 0x8bb0aa, roughness: 0.18, metalness: 0.08 }));
      dish.position.y = -0.14;
      const baseLayer = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.42), pal.primary(0.62, 0.02));
      baseLayer.position.y = -0.06;
      const jellyLayer = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.075, 0.41), pal.accent(0.18, 0.08, 0.1));
      jellyLayer.position.y = 0.032;
      const topLayer = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.07, 0.39), pal.light(0.54, 0.02));
      topLayer.position.y = 0.102;
      g.add(dish, baseLayer, jellyLayer, topLayer);
      // Tiny golden osmanthus blossoms scattered on top
      const blossomMat = new THREE.MeshStandardMaterial({ color: 0xf4b632, roughness: 0.35 });
      for (const [bx, bz] of [[-0.1, -0.08], [0.08, -0.1], [0.0, 0.02], [-0.08, 0.1], [0.11, 0.07]]) {
        const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.032, 0), blossomMat);
        fl.position.set(bx, 0.15, bz);
        g.add(fl);
      }
      break;
    }

    case 'cheese_wheel': {
      // Golden artisan cheese wheel with missing wedge + side slice + recessed Swiss holes
      const cheeseMat = pal.primary(0.46, 0.03);
      const rindMat = pal.accent(0.58, 0.04);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 24, 1, false, 0.45, Math.PI * 1.72), cheeseMat);
      const topRind = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.022, 8, 22, Math.PI * 1.72), rindMat);
      topRind.rotation.x = Math.PI / 2;
      topRind.rotation.z = -0.45;
      topRind.position.y = 0.11;
      // Cut inner faces closing the wedge
      const cutMat = pal.light(0.52, 0.02);
      for (const ang of [0.45, 0.45 + Math.PI * 1.72]) {
        const face = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.24), cutMat);
        face.material.side = THREE.DoubleSide;
        face.position.set(Math.sin(ang) * 0.18, 0, Math.cos(ang) * 0.18);
        face.rotation.y = ang + Math.PI / 2;
        g.add(face);
      }
      // Detached cheese wedge slightly perched outward
      const wedge = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 8, 1, false, 0, 0.65), cheeseMat);
      wedge.position.set(0.14, 0.01, 0.16);
      wedge.rotation.y = -0.15;
      // Recessed Swiss holes
      const holeMat = pal.accent(0.75, 0.02);
      for (const [hx, hy, hz, hr] of [
        [-0.14, 0.125, -0.06, 0.048],
        [0.06, 0.125, -0.18, 0.038],
        [-0.18, 0.125, 0.12, 0.035],
        [-0.35, 0.02, -0.05, 0.044],
        [0.18, -0.02, -0.30, 0.040],
      ]) {
        const hole = new THREE.Mesh(new THREE.SphereGeometry(hr, 10, 8), holeMat);
        hole.scale.set(1, 0.55, 1);
        hole.position.set(hx, hy, hz);
        g.add(hole);
      }
      g.add(wheel, topRind, wedge);
      break;
    }

    case 'candied_haw': {
      // Tanghulu: bamboo skewer + 5 glossy candied scarlet hawthorn berries + sesame & paper wrap
      const skewer = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 1.05, 8), pal.accent(0.65, 0.04));
      g.add(skewer);
      const hawMat = pal.primary(0.08, 0.14, 0.08);
      const glazeMat = new THREE.MeshStandardMaterial({ color: 0xfff3d8, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.45 });
      for (let i = 0; i < 5; i++) {
        const by = -0.12 + i * 0.155;
        const berry = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12), hawMat);
        berry.scale.set(1.06, 0.86, 1.06);
        berry.position.y = by;
        const glaze = new THREE.Mesh(new THREE.SphereGeometry(0.101, 14, 10), glazeMat);
        glaze.scale.set(1.06, 0.86, 1.06);
        glaze.position.y = by;
        g.add(berry, glaze);
      }
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.022, 0.22, 10), new THREE.MeshStandardMaterial({ color: 0xead8b0, roughness: 0.8 }));
      grip.position.y = -0.38;
      g.add(grip);
      g.rotation.z = -0.35;
      break;
    }

    case 'ice_crystal': {
      // Cluster of 5 sharp hexagonal ice crystal spires with frosty glowing core
      const iceMat = pal.primary(0.10, 0.22, 0.22);
      const tipMat = pal.accent(0.08, 0.28, 0.18);
      const spires: [number, number, number, number, number, number][] = [
        [0, 0, 0.13, 0.72, 0, 0],
        [0.14, 0.06, 0.09, 0.50, 0.24, -0.32],
        [-0.13, 0.08, 0.085, 0.46, -0.22, 0.30],
        [0.04, -0.14, 0.075, 0.40, 0.34, 0.12],
        [-0.08, -0.10, 0.07, 0.36, -0.28, -0.22],
      ];
      for (const [sx, sz, rad, h, rx, rz] of spires) {
        const spire = new THREE.Group();
        spire.position.set(sx, -0.28, sz);
        spire.rotation.set(rx, sx * 4, rz);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.82, rad, h, 6), iceMat);
        shaft.position.y = h * 0.5;
        const point = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.82, rad * 1.9, 6), tipMat);
        point.position.y = h + rad * 0.95;
        spire.add(shaft, point);
        g.add(spire);
      }
      const frostBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.06, 6), tipMat);
      frostBase.position.y = -0.30;
      g.add(frostBase);
      break;
    }

    case 'pagoda': {
      // 3-tier octagonal Song pagoda with flared eaves, dark arches & gilded finial spire
      const wallMat = pal.primary(0.55, 0.06);
      const roofMat = pal.accent(0.36, 0.18);
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.39, 0.10, 8), pal.dark(0.7, 0.04));
      plinth.position.y = -0.44;
      g.add(plinth);
      let y = -0.39;
      for (let tier = 0; tier < 3; tier++) {
        const s = 1 - tier * 0.22;
        const storyH = 0.22 * s + 0.04;
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * s, 0.26 * s, storyH, 8), wallMat);
        body.position.y = y + storyH * 0.5;
        const eave = new THREE.Mesh(new THREE.ConeGeometry(0.38 * s, 0.12 * s + 0.03, 8), roofMat);
        eave.position.y = y + storyH + 0.04;
        const windowBand = new THREE.Mesh(new THREE.CylinderGeometry(0.252 * s, 0.252 * s, storyH * 0.34, 8), pal.ink);
        windowBand.position.y = y + storyH * 0.5;
        g.add(body, eave, windowBand);
        y += storyH + 0.07;
      }
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.22, 8), pal.gold);
      spire.position.y = y + 0.10;
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), pal.gold);
      bead.position.y = y + 0.02;
      g.add(spire, bead);
      break;
    }

    case 'pavilion': {
      // Hexagonal Song garden pavilion: stone terrace, 6 lacquer pillars, balustrades & double eave roof
      const pillarMat = pal.primary(0.32, 0.10);
      const roofMat = pal.accent(0.38, 0.16);
      const terrace = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.44, 0.09, 6), pal.light(0.68, 0.04));
      terrace.position.y = -0.36;
      g.add(terrace);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.42, 8), pillarMat);
        col.position.set(Math.cos(ang) * 0.30, -0.11, Math.sin(ang) * 0.30);
        g.add(col);
      }
      const rail = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.022, 6, 6), pillarMat);
      rail.rotation.x = Math.PI / 2;
      rail.position.y = -0.22;
      const lowRoof = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.18, 6), roofMat);
      lowRoof.position.y = 0.17;
      const upperNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.09, 6), pillarMat);
      upperNeck.position.y = 0.24;
      const topRoof = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.22, 6), roofMat);
      topRoof.position.y = 0.36;
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), pal.gold);
      finial.position.y = 0.49;
      g.add(rail, lowRoof, upperNeck, topRoof, finial);
      break;
    }

    case 'arch_gate': {
      // Three-bay Song Paifang ceremonial archway with inscribed central plaque & stepped tile roofs
      const woodMat = pal.primary(0.38, 0.08);
      const trimMat = pal.accent(0.26, 0.72);
      const xs = [-0.42, -0.18, 0.18, 0.42];
      for (let i = 0; i < xs.length; i++) {
        const tall = i === 1 || i === 2;
        const h = tall ? 0.66 : 0.48;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, h, 8), woodMat);
        post.position.set(xs[i], -0.34 + h * 0.5, 0);
        const drum = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.12), pal.light(0.65, 0.04));
        drum.position.set(xs[i], -0.34, 0);
        g.add(post, drum);
      }
      const mainBeam = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.065, 0.08), woodMat);
      mainBeam.position.y = 0.08;
      const topBeam = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.08), woodMat);
      topBeam.position.y = 0.26;
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.04), trimMat);
      plaque.position.set(0, 0.17, 0.035);
      const centerRoof = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.22), pal.dark(0.45, 0.14));
      centerRoof.position.y = 0.34;
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.04, 0.06), trimMat);
      ridge.position.y = 0.39;
      for (const sx of [-1, 1]) {
        const sideRoof = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.065, 0.18), pal.dark(0.45, 0.14));
        sideRoof.position.set(sx * 0.33, 0.15, 0);
        g.add(sideRoof);
      }
      g.add(mainBeam, topBeam, plaque, centerRoof, ridge);
      break;
    }

    case 'taihu_rock': {
      // Sculpted porous Taihu scholar limestone peak on carved rosewood plinth
      const rockMat = pal.primary(0.76, 0.04);
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.10, 0.38), pal.accent(0.42, 0.06));
      plinth.position.y = -0.34;
      g.add(plinth);
      const blobs: [number, number, number, number, number, number][] = [
        [-0.14, -0.14, 0.0, 0.18, 0.24, 0.15],
        [0.14, -0.12, 0.02, 0.16, 0.22, 0.14],
        [-0.16, 0.12, -0.02, 0.14, 0.20, 0.12],
        [0.15, 0.14, 0.02, 0.15, 0.22, 0.13],
        [0.0, 0.28, 0.0, 0.24, 0.14, 0.13],
        [0.08, 0.40, -0.02, 0.14, 0.14, 0.10],
      ];
      for (const [bx, by, bz, sx, sy, sz] of blobs) {
        const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), rockMat);
        chunk.scale.set(sx, sy, sz);
        chunk.position.set(bx, by, bz);
        chunk.rotation.set(bx * 3, by * 2, bz * 4);
        g.add(chunk);
      }
      break;
    }

    case 'koi_fish': {
      // Graceful S-curved leaping Koi carp with calico patches & flowing ribbon fins
      const bodyMat = pal.primary(0.22, 0.10);
      const spotMat = pal.accent(0.24, 0.06);
      const segs: [number, number, number, number][] = [
        [-0.30, 0.06, 0.04, 0.10],
        [-0.16, 0.08, 0.06, 0.14],
        [0.0, 0.04, 0.0, 0.13],
        [0.15, -0.02, -0.06, 0.095],
        [0.27, -0.04, -0.04, 0.06],
      ];
      for (let i = 0; i < segs.length; i++) {
        const [x, y, z, r] = segs[i];
        const s = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), i === 1 || i === 3 ? spotMat : bodyMat);
        s.scale.set(1.25, 0.92, 0.78);
        s.position.set(x, y, z);
        g.add(s);
      }
      // Flowing tail fin
      for (const sy of [-1, 1]) {
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 4), spotMat);
        tail.scale.set(1.0, 1.0, 0.22);
        tail.position.set(0.37, -0.04 + sy * 0.06, -0.01);
        tail.rotation.z = -Math.PI / 2 + sy * 0.42;
        g.add(tail);
      }
      // Pectoral & dorsal fins
      for (const sz of [-1, 1]) {
        const pfin = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 4), bodyMat);
        pfin.scale.set(1.0, 1.0, 0.2);
        pfin.position.set(-0.14, -0.02, sz * 0.14);
        pfin.rotation.set(sz * 0.75, 0, 0.55);
        g.add(pfin);
      }
      const dorsal = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.02), bodyMat);
      dorsal.position.set(-0.02, 0.16, 0.02);
      dorsal.rotation.z = -0.18;
      // Eyes
      for (const sz of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), pal.ink);
        eye.position.set(-0.34, 0.09, 0.04 + sz * 0.065);
        g.add(eye);
      }
      g.add(dorsal);
      break;
    }

    case 'scroll_painting': {
      // Partially unrolled landscape scroll with twin rosewood rollers, celadon bands & seal
      const paperMat = pal.primary(0.80, 0.02);
      const brocadeMat = pal.accent(0.56, 0.05);
      const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.024, 0.44), paperMat);
      const leftBand = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.028, 0.44), brocadeMat);
      leftBand.position.x = -0.32;
      const rightBand = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.028, 0.44), brocadeMat);
      rightBand.position.x = 0.32;
      g.add(sheet, leftBand, rightBand);
      for (const sx of [-1, 1]) {
        const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.54, 14), pal.wood);
        roller.rotation.x = Math.PI / 2;
        roller.position.set(sx * 0.38, 0.028, 0);
        g.add(roller);
        for (const sz of [-1, 1]) {
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.05, 12), pal.gold);
          cap.rotation.x = Math.PI / 2;
          cap.position.set(sx * 0.38, 0.028, sz * 0.28);
          g.add(cap);
        }
      }
      // Subtle painted ink-mountain motif & red artist seal on canvas
      const mtn1 = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.03, 5), pal.ink);
      mtn1.scale.set(1.2, 0.4, 1.0);
      mtn1.position.set(-0.08, 0.018, -0.02);
      const mtn2 = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.026, 5), brocadeMat);
      mtn2.scale.set(1.1, 0.4, 1.0);
      mtn2.position.set(0.08, 0.016, 0.05);
      const seal = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.05), new THREE.MeshStandardMaterial({ color: 0xc9352b, roughness: 0.45 }));
      seal.position.set(0.19, 0.018, -0.12);
      g.add(mtn1, mtn2, seal);
      break;
    }

    case 'book_tower': {
      // Staggered stack of 5 Song thread-bound volumes with title slips & gold stitching
      const coverMat = pal.primary(0.62, 0.05);
      const pageMat = pal.accent(0.84, 0.02);
      const slipMat = new THREE.MeshStandardMaterial({ color: 0xf6efde, roughness: 0.78 });
      for (let i = 0; i < 5; i++) {
        const bk = new THREE.Group();
        bk.position.y = -0.26 + i * 0.125;
        bk.rotation.y = (i - 2) * 0.22;
        const pages = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.095, 0.34), pageMat);
        const topCov = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.018, 0.36), coverMat);
        topCov.position.y = 0.052;
        const botCov = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.018, 0.36), coverMat);
        botCov.position.y = -0.052;
        const spine = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.365), coverMat);
        spine.position.x = -0.23;
        const slip = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.008, 0.18), slipMat);
        slip.position.set(0.12, 0.064, 0);
        bk.add(pages, topCov, botCov, spine, slip);
        g.add(bk);
      }
      break;
    }

    case 'war_drum': {
      // Barrel-shaped vermilion lacquer Tang/Song drum with brass rivets, X-stand & drumsticks
      const shellPts = [
        new THREE.Vector2(0.24, -0.22),
        new THREE.Vector2(0.30, -0.10),
        new THREE.Vector2(0.32, 0.0),
        new THREE.Vector2(0.30, 0.10),
        new THREE.Vector2(0.24, 0.22),
      ];
      const barrel = new THREE.Mesh(new THREE.LatheGeometry(shellPts, 24), pal.primary(0.28, 0.12));
      barrel.rotation.z = Math.PI / 2;
      barrel.position.y = 0.08;
      const headMat = pal.accent(0.74, 0.04);
      for (const sx of [-1, 1]) {
        const head = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.025, 22), headMat);
        head.rotation.z = Math.PI / 2;
        head.position.set(sx * 0.22, 0.08, 0);
        const rivetRing = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.016, 8, 22), pal.gold);
        rivetRing.rotation.y = Math.PI / 2;
        rivetRing.position.set(sx * 0.20, 0.08, 0);
        g.add(head, rivetRing);
      }
      // Crossed wood stand
      for (const ang of [0.58, -0.58]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.36), pal.wood);
        leg.rotation.z = ang;
        leg.position.y = -0.16;
        g.add(leg);
      }
      // Drumsticks resting on top
      for (const sz of [-0.07, 0.07]) {
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.44, 8), pal.wood);
        stick.rotation.z = Math.PI / 2;
        stick.rotation.y = sz * 2.5;
        stick.position.set(0, 0.42, sz);
        const mallet = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), headMat);
        mallet.position.set(0.21, 0.42, sz * 1.4);
        g.add(stick, mallet);
      }
      g.add(barrel);
      break;
    }

    case 'bronze_ding': {
      // Ritual patinated bronze rectangular cauldron with 4 legs, twin upright loop handles & relief band
      const bronzeMat = pal.primary(0.32, 0.72);
      const reliefMat = pal.accent(0.26, 0.84);
      const belly = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.30, 0.38), bronzeMat);
      belly.position.y = 0.04;
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.44), reliefMat);
      rim.position.y = 0.20;
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.40), reliefMat);
      band.position.y = 0.06;
      const cavity = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.30), pal.ink);
      cavity.position.y = 0.215;
      g.add(belly, rim, band, cavity);
      for (const sx of [-0.18, 0.18]) {
        for (const sz of [-0.13, 0.13]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.036, 0.32, 10), bronzeMat);
          leg.position.set(sx, -0.24, sz);
          g.add(leg);
        }
        // Twin upright cauldron handles
        const handle = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.022, 8, 16, Math.PI), reliefMat);
        handle.position.set(sx * 1.28, 0.23, 0);
        g.add(handle);
      }
      break;
    }

    case 'cloud_totem': {
      // Auspicious Ruyi cloud spiral crest & carved guardian medallion on octagonal base
      const mainMat = pal.primary(0.28, 0.65);
      const accMat = pal.accent(0.34, 0.35);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.29, 0.10, 8), pal.wood);
      base.position.y = -0.34;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.42, 8), mainMat);
      pillar.position.y = -0.08;
      const medallion = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 16), accMat);
      medallion.rotation.x = Math.PI / 2;
      medallion.position.y = 0.16;
      const crestRing = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.028, 10, 24), pal.gold);
      crestRing.position.y = 0.16;
      g.add(base, pillar, medallion, crestRing);
      for (const sx of [-1, 1]) {
        const curl1 = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 8, 16, Math.PI * 1.5), mainMat);
        curl1.position.set(sx * 0.28, 0.14, 0);
        curl1.rotation.z = sx > 0 ? -0.4 : 2.2;
        const curl2 = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.026, 8, 14, Math.PI * 1.4), pal.gold);
        curl2.position.set(sx * 0.21, -0.06, 0);
        g.add(curl1, curl2);
      }
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 12), pal.gold);
      pearl.position.y = 0.42;
      g.add(pearl);
      break;
    }

    case 'star_orb': {
      // Song Su Song brass armillary celestial sphere with 3 tilted rings & starry indigo core
      const brassMat = pal.primary(0.22, 0.86);
      const coreMat = pal.accent(0.26, 0.35, 0.18);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14), coreMat);
      core.position.y = 0.08;
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.020, 10, 32), brassMat);
      r1.position.y = 0.08;
      const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.018, 10, 32), brassMat);
      r2.position.y = 0.08;
      r2.rotation.set(Math.PI / 3, Math.PI / 4, 0);
      const r3 = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.016, 10, 28), pal.gold);
      r3.position.y = 0.08;
      r3.rotation.set(-Math.PI / 3, -Math.PI / 5, Math.PI / 6);
      const axis = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.64, 8), brassMat);
      axis.position.y = 0.08;
      axis.rotation.z = 0.4;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.07, 16), pal.wood);
      base.position.y = -0.34;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 0.16, 10), brassMat);
      stem.position.y = -0.24;
      g.add(core, r1, r2, r3, axis, base, stem);
      break;
    }

    case 'bonsai_pine': {
      // Glazed celadon bonsai tray + gnarled leaning trunk + 3 cloud-sculpted emerald pine pads
      const foliageMat = pal.primary(0.68, 0.03);
      const potMat = pal.accent(0.20, 0.10);
      const pot = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.15, 0.38), potMat);
      pot.position.y = -0.28;
      const soil = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.30), pal.ink);
      soil.position.y = -0.20;
      const trunkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.08, -0.20, 0),
        new THREE.Vector3(-0.02, -0.02, 0.03),
        new THREE.Vector3(0.10, 0.14, -0.02),
        new THREE.Vector3(0.22, 0.24, 0.0),
      ]);
      const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 14, 0.042, 8, false), pal.wood);
      const pads: [number, number, number, number, number][] = [
        [-0.14, 0.12, 0.04, 0.19, 0.075],
        [0.06, 0.26, -0.02, 0.22, 0.085],
        [0.24, 0.20, 0.02, 0.18, 0.07],
      ];
      for (const [px, py, pz, rx, ry] of pads) {
        const pad = new THREE.Mesh(new THREE.DodecahedronGeometry(rx, 1), foliageMat);
        pad.scale.set(1.25, ry / rx, 0.95);
        pad.position.set(px, py, pz);
        g.add(pad);
      }
      g.add(pot, soil, trunk);
      break;
    }

    case 'generic_curio':
    default: {
      // Sculpted Song curio double-gourd totem with orbiting golden ring & gem finial
      const curioPts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.16, 0.0),
        new THREE.Vector2(0.24, 0.10),
        new THREE.Vector2(0.22, 0.22),
        new THREE.Vector2(0.11, 0.31),
        new THREE.Vector2(0.16, 0.42),
        new THREE.Vector2(0.12, 0.52),
        new THREE.Vector2(0.05, 0.58),
        new THREE.Vector2(0.0, 0.60),
      ];
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.08, 8), pal.wood);
      base.position.y = -0.04;
      const vessel = new THREE.Mesh(new THREE.LatheGeometry(curioPts, 22), pal.primary(0.18, 0.22));
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.018, 10, 26), pal.accent(0.24, 0.80));
      halo.position.y = 0.30;
      halo.rotation.set(0.55, 0.35, 0);
      const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), pal.accent(0.16, 0.65, 0.15));
      finial.position.y = 0.65;
      g.add(base, vessel, halo, finial);
      break;
    }
  }

  return g;
}

/**
 * Museum-quality procedural 3D miniature synthesizer for AI-created sticky props and roadside sculptures.
 * Guaranteed centered cleanly at local origin (0,0,0), shadow-enabled, normalized to ~0.40m * scale.
 */
export function buildProceduralMiniature(
  archetype: ProceduralArchetype,
  primaryColor: string,
  accentColor: string,
  scale = 1.0
): THREE.Group {
  const safeArchetype: ProceduralArchetype = ARCHETYPE_CATALOG[archetype] ? archetype : 'generic_curio';
  const meta = ARCHETYPE_CATALOG[safeArchetype];
  const safeScale = Number.isFinite(scale) ? Math.max(0.25, Math.min(10, scale)) : 1.0;

  const pal = makePalette(primaryColor || meta.defaultPrimary, accentColor || meta.defaultAccent);
  const inner = buildArchetypeGeometry(safeArchetype, pal);

  inner.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  // Measure bounds, center at exact local origin (0,0,0), normalize span
  const box = new THREE.Box3().setFromObject(inner);
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);
  inner.position.sub(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const finalScale = (meta.targetSpan / maxDim) * safeScale;

  const pivotHolder = new THREE.Group();
  pivotHolder.add(inner);
  pivotHolder.scale.setScalar(finalScale);

  const root = new THREE.Group();
  root.name = `ProceduralMiniature_${safeArchetype}`;
  root.add(pivotHolder);
  root.userData = {
    archetype: safeArchetype,
    halfHeight: size.y * 0.5 * finalScale,
    halfWidth: size.x * 0.5 * finalScale,
    halfDepth: size.z * 0.5 * finalScale,
  };

  return root;
}

// ============================================================================
// Natural-Language Concept & Atmosphere Extractor (Real-Time Live Forge Preview)
// ============================================================================

const ATMOSPHERE_RULES: { preset: AtmospherePreset; regex: RegExp; weight: number }[] = [
  { preset: 'celestial_observatory', regex: /九霄|观星|星轨|星空|银河|浑天仪|天枢|星辰|失重|紫微|宇宙|仙境|cosmos|star|celestial|gravity/i, weight: 3 },
  { preset: 'autumn_bamboo', regex: /霜枫|竹涧|丹枫|枫叶|秋林|悬竹|竹崖|峡谷|竹林|翠竹|修竹|autumn|maple|bamboo|canyon/i, weight: 3 },
  { preset: 'incense_pavilion', regex: /博山|熏风|香炉|沉香|熏阁|热风|香烟|琥珀|香塔|incense|censer|thermal/i, weight: 3 },
  { preset: 'moonlit_lantern', regex: /月夜|夜晚|灯笼|红灯|夜市|元宵|孤月|明月|星夜|夜色|night|moon|lantern/i, weight: 3 },
  { preset: 'snow_plum', regex: /白雪|雪落|寒梅|冬日|凛冬|玄冰|冰晶|冰雪|寒冰|霜雪|飞雪|snow|winter|frost|ice|plum/i, weight: 3 },
  { preset: 'misty_rain', regex: /烟雨|江南|汝窑|水榭|茶馆|荷花|细雨|雨|雾|云雾|水乡|青瓷|rain|mist|lotus|tea|celadon/i, weight: 3 },
  { preset: 'imperial_gold', regex: /御书房|金殿|皇宫|宫廷|机枢|典籍|金匮|御府|五行|长安|鎏金|黄金|宝库|元宝|方鼎|战鼓|imperial|palace|gold|royal|clockwork/i, weight: 2.5 },
  { preset: 'cinnabar_dream', regex: /朱砂|幻梦|地狱|绯红|丹霞|甜品|桂花糕|奶酪|冰糖葫芦|庙会|狂欢|dream|cinnabar|hell|candy|dessert|cheese/i, weight: 2 },
  { preset: 'song_noon', regex: /书案|午后|暖阳|文房|宣纸|宋韵|墨|noon|sun|study/i, weight: 1 },
];

const THEME_FALLBACK_ITEMS: Record<
  AtmospherePreset,
  { props: ProceduralArchetype[]; decor: ProceduralArchetype[] }
> = {
  song_noon: {
    props: ['teacup', 'folding_fan', 'chess_piece'],
    decor: ['scroll_painting', 'book_tower', 'bonsai_pine', 'taihu_rock'],
  },
  incense_pavilion: {
    props: ['teapot', 'folding_fan', 'cloud_totem'],
    decor: ['bronze_ding', 'pavilion', 'pagoda', 'taihu_rock'],
  },
  moonlit_lantern: {
    props: ['lantern', 'star_orb', 'folding_fan'],
    decor: ['lantern', 'arch_gate', 'pavilion', 'pagoda'],
  },
  misty_rain: {
    props: ['teacup', 'lotus', 'teapot'],
    decor: ['bamboo_grove', 'taihu_rock', 'pavilion', 'lotus'],
  },
  autumn_bamboo: {
    props: ['windmill', 'folding_fan', 'bamboo_grove'],
    decor: ['bamboo_grove', 'war_drum', 'pavilion', 'taihu_rock'],
  },
  imperial_gold: {
    props: ['gold_ingot', 'jade_pendant', 'sword'],
    decor: ['bronze_ding', 'arch_gate', 'cloud_totem', 'war_drum'],
  },
  snow_plum: {
    props: ['plum_branch', 'jade_pendant', 'ice_crystal'],
    decor: ['plum_branch', 'ice_crystal', 'book_tower', 'pagoda'],
  },
  celestial_observatory: {
    props: ['star_orb', 'bagua_disc', 'jade_pendant'],
    decor: ['star_orb', 'cloud_totem', 'pagoda', 'arch_gate'],
  },
  cinnabar_dream: {
    props: ['pastry_cake', 'candied_haw', 'koi_fish'],
    decor: ['lantern', 'cloud_totem', 'windmill', 'pavilion'],
  },
};

function detectAtmosphere(prompt: string): LevelAtmosphereSpec {
  const p = prompt.trim();
  let bestPreset: AtmospherePreset = 'song_noon';
  let bestScore = 0;

  for (const rule of ATMOSPHERE_RULES) {
    const matches = p.match(new RegExp(rule.regex.source, 'gi'));
    if (matches && matches.length > 0) {
      const score = matches.length * rule.weight + (rule.preset === 'song_noon' ? 0 : 1);
      if (score > bestScore) {
        bestScore = score;
        bestPreset = rule.preset;
      }
    }
  }
  return { ...DEFAULT_ATMOSPHERES[bestPreset] };
}

function resolveColorNearMatch(prompt: string, matchIndex: number, meta: ArchetypeMeta): { primary: string; accent: string } {
  const windowStart = Math.max(0, matchIndex - 5);
  const windowText = prompt.slice(windowStart, matchIndex + 6);
  for (const mod of COLOR_MODIFIERS) {
    if (mod.regex.test(windowText)) {
      return {
        primary: mod.primary,
        accent: mod.accent ?? meta.defaultAccent,
      };
    }
  }
  return { primary: meta.defaultPrimary, accent: meta.defaultAccent };
}

function buildMatchedDisplayName(prompt: string, matchText: string, matchIndex: number, meta: ArchetypeMeta): string {
  // Preserve poetic user phrasing like "白玉元宝" or "青铜剑" when a color/material word precedes the match
  const prefix = prompt.slice(Math.max(0, matchIndex - 2), matchIndex);
  if (/^(白玉|青铜|黄金|鎏金|紫砂|朱漆|玄冰|翡翠|天青|红木|竹木|水墨|绯红|冰糖)$/.test(prefix)) {
    const combined = `${prefix}${matchText}`;
    if (combined.length >= 2 && combined.length <= 6) return combined;
  }
  if (/^[\u4e00-\u9fa5]{2,5}$/.test(matchText)) {
    // Prefer canonical evocative name if match was a single generic word like "剑" or "灯"
    return matchText.length >= 3 ? matchText : meta.defaultName;
  }
  return meta.defaultName;
}

function extractCreativeUnknownNouns(prompt: string, matchedSpans: string[]): string[] {
  // Remove longest matched spans first so "紫砂茶壶" doesn't leave "茶壶" behind
  const sortedSpans = [...matchedSpans].filter((s) => s.length >= 2).sort((a, b) => b.length - a.length);
  let residual = prompt;
  for (const span of sortedSpans) {
    residual = residual.split(span).join(' ');
  }
  // Remove atmosphere/mood adjectives, common stop words, verbs, and obstacle keywords
  const stopWords =
    /月夜|烟雨|雪落|寒冬|暖阳|午后|夜晚|孤月|明月|江南|御殿|丹霞|绯红|书案|关卡|赛道|机关|障碍|疯狂|地狱|仙境|大冒险|全都是|满桌|满地|一只|一座|一个|一片|会飞的|会飞|神奇的|神奇|奇遇|甜品|庙会|古风|东方|宋明|奇幻|神秘|超难|简单|好玩|可以|需要|想要|生成|造案|极速|滑行|起飞|移动|旋转|平衡|挑战|迷宫|狂风|热风|侧风|摆锤|裁刀|吊桥|断桥|铜铃|矮门|笔架|青铜尺|磁吸|跷跷板|风车|纸筏|浮筏|升降|玉玺|弹跳|印泥|双轨|配|和|与|的|之|在|上|中|里/g;
  const cleaned = residual
    .replace(/[，。！？、,.!?;；：:\-\s/()（）《》「」【】"']+/g, ' ')
    .replace(stopWords, ' ');
  const tokens = cleaned
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => /^[\u4e00-\u9fa5]{2,4}$/.test(t));
  const out: string[] = [];
  for (const tok of tokens) {
    if (sortedSpans.some((s) => s.includes(tok))) continue;
    if (!out.includes(tok)) out.push(tok);
    if (out.length >= 2) break;
  }
  return out;
}

function detectObstacleTags(prompt: string): string[] {
  const tags: string[] = [];
  const add = (label: string) => {
    if (!tags.includes(label)) tags.push(label);
  };

  if (/风车|扫杆|旋转|风轮|windmill|sweeper/i.test(prompt)) add('风车旋扫');
  if (/跷跷板|天平|平衡桥|翘板|seesaw|balance/i.test(prompt)) add('天平跷跷板');
  if (/纸筏|浮筏|摆渡|移动平台|飞舟|穿梭|渡船|shuttle|ferry|raft/i.test(prompt)) add('宣纸摆渡筏');
  if (/玉玺|升降|压柱|机关柱|八卦|冲压|柱|piston|stamp|elevator/i.test(prompt)) add('玉玺升降柱');
  if (/狂风|侧风|大风|双轨|毛笔|wind|gale/i.test(prompt)) add('狂风毛笔双轨');
  if (/热风|香炉|起飞|滑翔|飞|仙境|云海|thermal|fly/i.test(prompt)) add('博山热风升空');
  if (/摆锤|裁刀|裁纸刀|斩|险|地狱|blade|pendulum/i.test(prompt)) add('裁纸刀摆锤');
  if (/桥|断桥|吊桥|铜铃|击铃|bell|bridge/i.test(prompt)) add('打铃宣纸吊桥');
  if (/磁|青铜尺|窄轨|玄磁|铁|magnet|ruler/i.test(prompt)) add('磁吸青铜窄尺');
  if (/矮门|笔架|瘦身|穿门|gate/i.test(prompt)) add('紫檀笔架矮门');
  if (/弹跳|跳|朱砂|断坑|飞跃|甜品|bounce|jump/i.test(prompt)) add('朱砂弹跳断坑');

  // Every AI-crafted course is a grand 10+ obstacle Ballance-style track!
  const defaultRoster = [
    '风车旋扫',
    '天平跷跷板',
    '宣纸摆渡筏',
    '玉玺升降柱',
    '狂风毛笔双轨',
    '磁吸青铜窄尺',
    '裁纸刀摆锤',
    '紫檀笔架矮门',
    '朱砂弹跳断坑',
    '打铃宣纸吊桥',
  ];
  for (const item of defaultRoster) {
    if (tags.length >= 6) break;
    add(item);
  }
  return tags.slice(0, 7);
}

/**
 * Real-time prompt semantic analyzer for AIWorkshopModal live preview AND aiLevelParser course synthesis.
 * Zero network latency, deterministic, handles arbitrary Chinese/English sentences.
 */
export function extractPromptConcepts(prompt: string): PromptConceptPreview {
  const clean = prompt.trim() || '月夜红灯笼古桥，满桌青铜剑与风车跷跷板';
  const theme = detectAtmosphere(clean);

  const matchedAll: {
    meta: ArchetypeMeta;
    name: string;
    primaryColor: string;
    accentColor: string;
    matchIndex: number;
    matchText: string;
  }[] = [];

  for (const key of Object.keys(ARCHETYPE_CATALOG) as ProceduralArchetype[]) {
    if (key === 'generic_curio') continue;
    const meta = ARCHETYPE_CATALOG[key];
    const m = clean.match(meta.keywords);
    if (m && m.index !== undefined) {
      const colors = resolveColorNearMatch(clean, m.index, meta);
      const name = buildMatchedDisplayName(clean, m[0], m.index, meta);
      matchedAll.push({
        meta,
        name,
        primaryColor: colors.primary,
        accentColor: colors.accent,
        matchIndex: m.index,
        matchText: m[0],
      });
    }
  }

  matchedAll.sort((a, b) => a.matchIndex - b.matchIndex);
  const matchedSpans = matchedAll.flatMap((m) => [m.matchText, m.name]);

  // Split matched archetypes into sticky collectible props (2-4) & roadside miniature decor (4-6 distinct types)
  const customPropsPreview: ConceptItemPreview[] = [];
  const customDecorPreview: ConceptItemPreview[] = [];
  const usedPropArchetypes = new Set<ProceduralArchetype>();
  const usedDecorArchetypes = new Set<ProceduralArchetype>();

  const pushProp = (
    name: string,
    archetype: ProceduralArchetype,
    primaryColor: string,
    accentColor: string,
    basePhysicsType: PropType
  ) => {
    if (usedPropArchetypes.has(archetype) && archetype !== 'generic_curio') return;
    usedPropArchetypes.add(archetype);
    customPropsPreview.push({
      name,
      archetype,
      primaryColor,
      accentColor,
      basePhysicsType,
      traitHint: PROP_CATALOG[basePhysicsType].traitBadge,
    });
  };

  const pushDecor = (
    name: string,
    archetype: ProceduralArchetype,
    primaryColor: string,
    accentColor: string
  ) => {
    if (usedDecorArchetypes.has(archetype) && archetype !== 'generic_curio') return;
    usedDecorArchetypes.add(archetype);
    customDecorPreview.push({
      name,
      archetype,
      primaryColor,
      accentColor,
    });
  };

  for (const item of matchedAll) {
    if ((item.meta.preferredRole === 'prop' || item.meta.preferredRole === 'both') && customPropsPreview.length < 4) {
      pushProp(item.name, item.meta.archetype, item.primaryColor, item.accentColor, item.meta.basePhysicsType);
    }
    if ((item.meta.preferredRole === 'decor' || item.meta.preferredRole === 'both') && customDecorPreview.length < 5) {
      pushDecor(item.name, item.meta.archetype, item.primaryColor, item.accentColor);
    }
  }

  // Synthesize bespoke generic_curio items for imaginative unknown nouns in the user's prompt!
  const unknownNouns = extractCreativeUnknownNouns(clean, matchedSpans);
  for (const noun of unknownNouns) {
    if (customPropsPreview.length < 4) {
      const tint = resolveColorNearMatch(clean, Math.max(0, clean.indexOf(noun)), ARCHETYPE_CATALOG.generic_curio);
      pushProp(noun, 'generic_curio', tint.primary, theme.ambientTint, 'celadon');
    } else if (customDecorPreview.length < 5) {
      pushDecor(`${noun}雕件`, 'generic_curio', theme.deskTint, theme.sunColor);
    }
  }

  // Ensure at least 3 distinct customProps and 4 distinct customDecor using theme-coherent Song-Ming objects
  const fallbacks = THEME_FALLBACK_ITEMS[theme.preset];
  for (const arch of fallbacks.props) {
    if (customPropsPreview.length >= 3) break;
    const meta = ARCHETYPE_CATALOG[arch];
    pushProp(meta.defaultName, arch, meta.defaultPrimary, meta.defaultAccent, meta.basePhysicsType);
  }
  for (const arch of fallbacks.decor) {
    if (customDecorPreview.length >= 4) break;
    const meta = ARCHETYPE_CATALOG[arch];
    pushDecor(meta.defaultName, arch, meta.defaultPrimary, meta.defaultAccent);
  }

  const obstacleTags = detectObstacleTags(clean);

  // Compose natural poetic 6-8 char Song title without broken character slicing
  const moodPrefix: Record<AtmospherePreset, string> = {
    song_noon: '暖日',
    incense_pavilion: '熏风',
    moonlit_lantern: '月夜',
    misty_rain: '烟雨',
    autumn_bamboo: '霜枫',
    imperial_gold: '御殿',
    snow_plum: '雪梅',
    celestial_observatory: '九霄',
    cinnabar_dream: '绯梦',
  };
  const shortenNoun = (s: string): string => {
    if (s.length <= 2) return s;
    if (s.length === 3) return s.endsWith('轮') || s.endsWith('糕') || s.endsWith('石') || s.endsWith('剑') ? s : s.slice(-2);
    // 4-5 char names like 宫廷红灯笼 -> 红灯, 青瓷茶盏 -> 茶盏, 冰糖葫芦 -> 糖葫, 寒梅折枝 -> 寒梅
    if (s.startsWith('冰糖')) return '糖葫';
    if (s.startsWith('寒梅')) return '寒梅';
    if (s.startsWith('宫廷')) return '红灯';
    if (s === '翠竹簇') return '修竹';
    if (s.startsWith('白玉')) return s.slice(2, 4);
    if (s.startsWith('青铜')) return s.slice(2, 4);
    return s.slice(-2);
  };
  const primaryShort = shortenNoun(customPropsPreview[0]?.name || '奇珍');
  const secondaryCandidate =
    customDecorPreview.find((d) => {
      const sh = shortenNoun(d.name);
      return sh !== primaryShort && !moodPrefix[theme.preset].includes(sh);
    })?.name ||
    customPropsPreview[1]?.name ||
    '惊鸿';
  const secondaryShort = shortenNoun(secondaryCandidate);
  const titleCore =
    secondaryShort === primaryShort
      ? `${moodPrefix[theme.preset]}${primaryShort}惊鸿案`
      : moodPrefix[theme.preset].includes(primaryShort)
        ? `${moodPrefix[theme.preset]}${secondaryShort}奇珍案`
        : `${moodPrefix[theme.preset]}${primaryShort}${secondaryShort}案`;
  const suggestedTitle = `番外 · ${titleCore}`;
  const estimatedObstacles = 12;

  const propNames = customPropsPreview.map((p) => p.name).join('、');
  const decorNames = customDecorPreview.slice(0, 4).map((d) => d.name).join('、');
  const summary = `氛围「${theme.label}」· 现雕可粘小物：${propNames} · 沿途微缩景致：${decorNames} · 含 ${estimatedObstacles} 重盘旋机关`;

  return {
    theme,
    customPropsPreview,
    customDecorPreview,
    obstacleTags,
    summary,
    suggestedTitle,
    estimatedObstacles,
  };
}
