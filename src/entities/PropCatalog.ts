export type PropType = 'coin' | 'cinnabar' | 'paper' | 'bamboo' | 'celadon' | 'magnet';

export interface PropDefinition {
  type: PropType;
  name: string;
  shortName: string;
  traitBadge: string;
  description: string;
  modelFile: string;
  colorHex: string;
  /** World-space approximate bounding radius for embed & envelope calculation (meters) */
  embedRadius: number;
  /** Physical collider description when welded to the compound ink ball */
  colliderShape: 'cylinder' | 'cuboid' | 'ball' | 'capsule';
  colliderHalfExtents: [number, number, number];
  /** Gameplay physics modifiers */
  mass: number;
  eccentricityWeight: number;
  restitution: number;
  friction: number;
  windBuoyancy: number; // positive = floats upward in thermal, negative = resists side wind
  magnetForce: number;
  /** Priority for short-press slim-down (higher = shed first) */
  slimPriority: number;
  /** Priority for long-charge projectile cannon (higher = fired first) */
  cannonPriority: number;
  /** Extra protruding radius added to envelope height/width */
  protrusion: number;
}

export const PROP_CATALOG: Record<PropType, PropDefinition> = {
  coin: {
    type: 'coin',
    name: '开元通宝',
    shortName: '铜钱',
    traitBadge: '压重抗风 · 破铃炮弹',
    description: '极重强偏心，抗强侧风，蓄力甩出可作高速炮弹击响铜铃',
    modelFile: './models/prop_coin.glb',
    colorHex: '#b48c46',
    embedRadius: 0.16,
    colliderShape: 'cylinder',
    colliderHalfExtents: [0.032, 0.16, 0.16],
    mass: 2.6,
    eccentricityWeight: 0.28,
    restitution: 0.15,
    friction: 0.45,
    windBuoyancy: -0.35,
    magnetForce: 0,
    slimPriority: 70,
    cannonPriority: 100,
    protrusion: 0.14,
  },
  cinnabar: {
    type: 'cinnabar',
    name: '朱砂印泥',
    shortName: '印泥',
    traitBadge: '高弹跃坑 · 强抓爬坡',
    description: '高弹性与超强抓地力，助力越过断坑与攀登湿滑坡道',
    modelFile: './models/prop_cinnabar.glb',
    colorHex: '#c83e2b',
    embedRadius: 0.15,
    colliderShape: 'cuboid',
    colliderHalfExtents: [0.13, 0.10, 0.11],
    mass: 1.1,
    eccentricityWeight: 0.14,
    restitution: 0.88,
    friction: 1.35,
    windBuoyancy: 0.04,
    magnetForce: 0,
    slimPriority: 45,
    cannonPriority: 65,
    protrusion: 0.12,
  },
  paper: {
    type: 'paper',
    name: '揉皱宣纸鹤',
    shortName: '纸鹤',
    traitBadge: '轻盈浮空 · 乘热风飞',
    description: '极轻高浮力，粘附 2~3 只即可借博山香炉热风盘旋升空',
    modelFile: './models/prop_paper_crane.glb',
    colorHex: '#f2ead8',
    embedRadius: 0.19,
    colliderShape: 'ball',
    colliderHalfExtents: [0.15, 0.15, 0.15],
    mass: 0.18,
    eccentricityWeight: 0.06,
    restitution: 0.2,
    friction: 0.5,
    windBuoyancy: 1.65,
    magnetForce: 0,
    slimPriority: 55,
    cannonPriority: 20,
    protrusion: 0.15,
  },
  bamboo: {
    type: 'bamboo',
    name: '竹算筹',
    shortName: '算筹',
    traitBadge: '拄拐畸变 · 优先甩瘦',
    description: '细长刚体大幅破坏滚圆度制造魔性颠簸，短按甩物优先脱身',
    modelFile: './models/prop_bamboo_stick.glb',
    colorHex: '#6e8b74',
    embedRadius: 0.22,
    colliderShape: 'cuboid',
    colliderHalfExtents: [0.31, 0.035, 0.042],
    mass: 0.85,
    eccentricityWeight: 0.36,
    restitution: 0.25,
    friction: 0.65,
    windBuoyancy: 0.15,
    magnetForce: 0,
    slimPriority: 100,
    cannonPriority: 50,
    protrusion: 0.26,
  },
  celadon: {
    type: 'celadon',
    name: '天青瓷珠',
    shortName: '瓷珠',
    traitBadge: '修圆降偏 · 丝滑提速',
    description: '釉面极低摩擦，自动填补凹坑降低偏心率，修复滚圆度提速',
    modelFile: './models/prop_celadon_bead.glb',
    colorHex: '#8faeb2',
    embedRadius: 0.13,
    colliderShape: 'ball',
    colliderHalfExtents: [0.125, 0.125, 0.125],
    mass: 0.7,
    eccentricityWeight: -0.22,
    restitution: 0.28,
    friction: 0.18,
    windBuoyancy: 0,
    magnetForce: 0,
    slimPriority: 20,
    cannonPriority: 40,
    protrusion: 0.08,
  },
  magnet: {
    type: 'magnet',
    name: '磁石镇纸碎',
    shortName: '磁石',
    traitBadge: '磁吸金轨 · 稳抓不滑',
    description: '靠近青铜尺等金属窄轨时激活法向磁吸力，牢牢吸附防坠落',
    modelFile: './models/prop_magnet_shard.glb',
    colorHex: '#4f7cb8',
    embedRadius: 0.14,
    colliderShape: 'cuboid',
    colliderHalfExtents: [0.13, 0.09, 0.11],
    mass: 1.8,
    eccentricityWeight: 0.16,
    restitution: 0.15,
    friction: 0.75,
    windBuoyancy: -0.1,
    magnetForce: 26.0,
    slimPriority: 60,
    cannonPriority: 85,
    protrusion: 0.11,
  },
};

export const PROP_TYPE_LIST: PropType[] = ['coin', 'cinnabar', 'paper', 'bamboo', 'celadon', 'magnet'];
