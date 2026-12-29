export type PropType = 'coin' | 'cinnabar' | 'paper' | 'bamboo' | 'celadon' | 'magnet';

export type PrimitiveColliderShape = 'cylinder' | 'roundCuboid' | 'ball' | 'capsule';

export interface PropDefinition {
  type: PropType;
  name: string;
  shortName: string;
  traitBadge: string;
  description: string;
  modelFile: string;
  colorHex: string;
  /** World-space approximate bounding radius for soft-ink embed calculation (meters) */
  embedRadius: number;
  /** Strict non-trimesh smooth primitive collider when welded to compound ink ball */
  colliderShape: PrimitiveColliderShape;
  /**
   * Shape dimensions:
   * - 'ball': [radius, radius, radius]
   * - 'cylinder': [halfHeightY, radiusXZ, radiusXZ]
   * - 'capsule': [halfSegmentX, radiusYZ, radiusYZ] (oriented along local X axis of bamboo rod!)
   * - 'roundCuboid': [outerHx, outerHy, outerHz] (beveled by colliderBorderRadius)
   */
  colliderHalfExtents: [number, number, number];
  colliderBorderRadius?: number;
  /** Virtual gameplay mass (kg) used for virtual COM eccentricity & wind resistance (sub-collider physical mass is fixed to 0.001) */
  virtualMass: number;
  eccentricityWeight: number;
  restitution: number;
  friction: number;
  windBuoyancy: number;
  magnetForce: number;
  /** Priority for short-press (<0.3s) slim-down (higher = shed first: bamboo & light clutter) */
  slimPriority: number;
  /** Priority for long-charge (0.5s-0.8s) projectile cannon (higher = fired first: heavy coins) */
  cannonPriority: number;
  /** Extra protruding radius added to dynamic envelope */
  protrusion: number;
}

export const PROP_CATALOG: Record<PropType, PropDefinition> = {
  coin: {
    type: 'coin',
    name: '开元通宝',
    shortName: '铜钱',
    traitBadge: '压重抗风 · 破铃炮弹',
    description: '极重强偏心，抗强侧风，长按蓄力首选作为高速炮弹击响铜铃',
    modelFile: './models/prop_coin.glb',
    colorHex: '#b48c46',
    embedRadius: 0.16,
    colliderShape: 'cylinder',
    colliderHalfExtents: [0.028, 0.155, 0.155],
    virtualMass: 2.6,
    eccentricityWeight: 0.28,
    restitution: 0.15,
    friction: 0.85,
    windBuoyancy: -0.35,
    magnetForce: 0,
    slimPriority: 55,
    cannonPriority: 220,
    protrusion: 0.13,
  },
  cinnabar: {
    type: 'cinnabar',
    name: '朱砂印泥',
    shortName: '印泥',
    traitBadge: '高弹跃坑 · 强抓爬坡',
    description: '动态提升弹性至 0.68–0.80 并赋予超强抓地力，助力越坑爬坡',
    modelFile: './models/prop_cinnabar.glb',
    colorHex: '#c83e2b',
    embedRadius: 0.15,
    colliderShape: 'roundCuboid',
    colliderHalfExtents: [0.132, 0.102, 0.112],
    colliderBorderRadius: 0.026,
    virtualMass: 1.1,
    eccentricityWeight: 0.14,
    restitution: 0.74,
    friction: 1.38,
    windBuoyancy: 0.04,
    magnetForce: 0,
    slimPriority: 65,
    cannonPriority: 110,
    protrusion: 0.11,
  },
  paper: {
    type: 'paper',
    name: '揉皱宣纸鹤',
    shortName: '纸鹤',
    traitBadge: '轻盈浮空 · 乘热风飞',
    description: '极轻高浮力，粘附 2~3 只即可借博山香炉热风盘旋升空',
    modelFile: './models/prop_paper_crane.glb',
    colorHex: '#f2ead8',
    embedRadius: 0.18,
    colliderShape: 'ball',
    colliderHalfExtents: [0.145, 0.145, 0.145],
    virtualMass: 0.18,
    eccentricityWeight: 0.06,
    restitution: 0.18,
    friction: 0.72,
    windBuoyancy: 1.65,
    magnetForce: 0,
    slimPriority: 145,
    cannonPriority: 20,
    protrusion: 0.14,
  },
  bamboo: {
    type: 'bamboo',
    name: '竹算筹',
    shortName: '算筹',
    traitBadge: '拄拐畸变 · 短按首甩',
    description: '光滑胶囊体细长突出制造拄拐颠簸笑点，短按轻甩第一顺位剥离瘦身',
    modelFile: './models/prop_bamboo_stick.glb',
    colorHex: '#6e8b74',
    embedRadius: 0.21,
    colliderShape: 'capsule',
    colliderHalfExtents: [0.275, 0.038, 0.038],
    virtualMass: 0.85,
    eccentricityWeight: 0.36,
    restitution: 0.20,
    friction: 0.88,
    windBuoyancy: 0.15,
    magnetForce: 0,
    slimPriority: 240,
    cannonPriority: 60,
    protrusion: 0.24,
  },
  celadon: {
    type: 'celadon',
    name: '天青瓷珠',
    shortName: '瓷珠',
    traitBadge: '修圆降偏 · 丝滑提速',
    description: '釉面顺滑，自动填补凹坑降低偏心率以修复滚圆度提速',
    modelFile: './models/prop_celadon_bead.glb',
    colorHex: '#8faeb2',
    embedRadius: 0.13,
    colliderShape: 'ball',
    colliderHalfExtents: [0.125, 0.125, 0.125],
    virtualMass: 0.7,
    eccentricityWeight: -0.22,
    restitution: 0.22,
    friction: 0.35,
    windBuoyancy: 0,
    magnetForce: 0,
    slimPriority: 15,
    cannonPriority: 45,
    protrusion: 0.08,
  },
  magnet: {
    type: 'magnet',
    name: '磁石镇纸碎',
    shortName: '磁石',
    traitBadge: '磁吸金轨 · 稳抓不滑',
    description: '靠近青铜尺窄轨时激活法向磁吸力防滑落，圆角碰撞体平顺过接缝',
    modelFile: './models/prop_magnet_shard.glb',
    colorHex: '#4f7cb8',
    embedRadius: 0.14,
    colliderShape: 'roundCuboid',
    colliderHalfExtents: [0.128, 0.090, 0.106],
    colliderBorderRadius: 0.024,
    virtualMass: 1.8,
    eccentricityWeight: 0.16,
    restitution: 0.15,
    friction: 0.95,
    windBuoyancy: -0.1,
    magnetForce: 28.0,
    slimPriority: 75,
    cannonPriority: 155,
    protrusion: 0.10,
  },
};

export const PROP_TYPE_LIST: PropType[] = ['coin', 'cinnabar', 'paper', 'bamboo', 'celadon', 'magnet'];
