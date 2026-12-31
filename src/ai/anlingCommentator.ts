import type { AiApiConfig, DanmakuItem } from '../store/gameStore';
import type { InkConstructKind } from './inkStrokeRecognizer';

export type CommentaryBucket =
  | 'start'
  | 'high_eccentricity'
  | 'bamboo_clown'
  | 'coin_hoarder'
  | 'paper_flight'
  | 'magnet_lock'
  | 'celadon_smooth'
  | 'gate_stuck'
  | 'slim_down'
  | 'bell_hit'
  | 'shatter_fall'
  | 'ink_heal'
  | 'close_save'
  | 'ink_create_bridge'
  | 'ink_create_wind'
  | 'ink_create_barrier'
  | 'ink_create_weight'
  | 'ink_create_trampoline'
  | 'ink_refill'
  | 'ink_undo'
  | 'ink_low';

export function getInkCreateCommentaryBucket(kind: InkConstructKind): CommentaryBucket {
  switch (kind) {
    case 'ink_bridge':
      return 'ink_create_bridge';
    case 'ink_wind':
      return 'ink_create_wind';
    case 'ink_barrier':
      return 'ink_create_barrier';
    case 'ink_weight':
      return 'ink_create_weight';
    case 'ink_trampoline':
      return 'ink_create_trampoline';
  }
}

/**
 * 100+ curated Song-storyteller × modern deadpan humorous cinnabar marginalia quotes ("朱批评书")
 * Bucketed accurately by live gameplay & Ink-to-World telemetry for instant zero-latency offline commentary.
 */
const LOCAL_BUCKETS: Record<CommentaryBucket, { mood: DanmakuItem['mood']; lines: string[] }> = {
  start: {
    mood: 'wisdom',
    lines: [
      '书案初开，狸奴踏墨出砚，列位看官且瞧它能滚圆几步！',
      '松烟新研，红巾飒飒——这书房今日怕是保不住整洁喽。',
      '莫笑墨团年少轻狂，待会儿沾满杂物便知何谓“寸步难圆”！',
      '案灵执朱笔候场：今日这一回，专治一切强迫症。',
      '踏球如履薄冰，小狸奴：本喵脚底生风，稳得很！',
    ],
  },
  high_eccentricity: {
    mood: 'tease',
    lines: [
      '好家伙！圆球生生滚成了糖葫芦，小狸奴的腰怕是要闪了！',
      '偏心率直冲云霄，这哪是滚墨，分明是书案拖拉机！',
      '歪得颇有宋代写意山水之风，只是小猫爪子快踩冒烟了。',
      '瞧这颠簸曲线，案灵我隔着宣纸都替猫主子晕车！',
      '建议申报非遗杂技：《红巾狸奴踩狼牙棒走钢丝》。',
      '重心已离家出走，全靠小狸奴尾巴甩成螺旋桨硬撑！',
    ],
  },
  bamboo_clown: {
    mood: 'tease',
    lines: [
      '哎呀！粘上竹算筹直接变成“拄拐墨团”，一步一磕头！',
      '横斜一根竹签，活脱脱像插了支避雷针在书案上蹦迪。',
      '竹算筹：我本用来算账，怎料成了猫主子的跷跷板？',
      '这步伐六亲不认，短按 Space 快把这碍事竹签甩出去罢！',
      '插满算筹似刺猬，书童见了连夜收拾包袱辞工！',
      '圆润是不可能圆润的，这一路主打一个“咣当咣当”！',
    ],
  },
  coin_hoarder: {
    mood: 'hype',
    lines: [
      '满身开元通宝叮当作响，小狸奴今日财运冲天，重如泰山！',
      '好个“财大气粗”的墨团，狂风吹来纹丝不动，稳若磐石！',
      '这身行头走过笔杆桥，连风伯都要拱手让道三分。',
      '粘这么多铜钱，待会儿见了香炉热风可别赖着不肯起飞哟！',
      '叮铃哐啷一路撒币——不对，是把币全焊在自己肚皮上了！',
      '满载铜钱蓄力一击，便是书案第一重炮手！',
    ],
  },
  paper_flight: {
    mood: 'hype',
    lines: [
      '裹上宣纸鹤乘熏风而起！此所谓“好风凭借力，送猫上青云”！',
      '轻如鸿毛，御烟凌空！小狸奴的红巾在半空猎猎生风！',
      '博山香炉一缕热烟，托起一团毛绒纸猫直上宋版高台！',
      '这波减重换装堪称教科书级轻功，案灵拍案叫绝！',
      '宣纸鹤展翅护驾，墨团居然也有飞檐走壁的一天！',
    ],
  },
  magnet_lock: {
    mood: 'wisdom',
    lines: [
      '磁石吸住青铜尺，滋滋作响——稳如老狗，滑不脱轨！',
      '墨家玄磁秘术发动！这窄尺桥如今走起来宽似长安大道。',
      '青铜尺遇磁石：咱们贴贴，绝不让小狸奴掉下书案！',
      '抓地力瞬间拉满，此刻只需盯紧头顶那两把大裁纸刀！',
      '稳！吸得死死的，物理老师看了都要给个甲上！',
    ],
  },
  celadon_smooth: {
    mood: 'hype',
    lines: [
      '汝窑天青瓷珠补齐凹坑！偏心骤降，如丝般顺滑提速！',
      '妙哉！一颗瓷珠填平崎岖，颠簸拖拉机秒变雅致跑车！',
      '天青釉面润如玉，小狸奴终于能直起腰杆优雅迈步啦。',
      '冰裂开片配乌墨，这滚圆度瞬间回归北宋御窑水准！',
      '丝滑得像刚抹了茶油，小心前面拐弯别刹不住车！',
    ],
  },
  gate_stuck: {
    mood: 'warn',
    lines: [
      '咚！卡在紫檀笔架门楣上了！身上挂太多宝贝胖得钻不过啦！',
      '紫檀笔架：此门净高一米三五，拒绝肥胖墨团强行闯关！',
      '快短按 Space（或点右侧甩墨键）原地瘦身，舍小利而过矮门！',
      '头可破血可流，铜钱竹签不可不甩——瘦身完瞬间丝滑穿过！',
      '小狸奴拼命缩脖子也救不了这身肥膘，快甩它两件下来！',
    ],
  },
  slim_down: {
    mood: 'hype',
    lines: [
      '哗啦一甩！多余杂物退散，墨团瞬间轻盈三分，漂亮！',
      '好一招“离心瘦身术”，这下矮门热风皆不在话下！',
      '断舍离乃宋代文人最高审美，甩得干脆利落！',
      '赘物飞散，小狸奴拍拍红巾：本喵又苗条回来啦！',
      '一甩解千愁，重心瞬间归位，接着冲！',
    ],
  },
  bell_hit: {
    mood: 'hype',
    lines: [
      '铛——！！百步穿杨一钱定音！青铜大铃余韵绕梁，宣纸吊桥降落！',
      '神乎其技！离心铜钱炮弹正中靶心，书案上下齐声喝彩！',
      '一击敲响古钟，熟宣长桥徐徐铺展，白玉玉玺就在彼岸！',
      '此等精准抛物线，莫不是宋代水运仪象台转世操刀？',
      '铛然清越！铜铃晃得头晕，乖乖把吊桥放了下来！',
    ],
  },
  shatter_fall: {
    mood: 'warn',
    lines: [
      '哎呦喂！稀里哗啦碎了一地宝贝，墨团也瘦了一圈！快找墨洼补补！',
      '裁纸刀一晃，满身家当天女散花——好在小狸奴轻功了得瞬间复位！',
      '胜败乃书房常事，掉下案头莫慌，咱秒回驿站东山再起！',
      '墨团损耗缩水 12%，小狸奴炸毛抗议：赔我松烟墨汁！',
      '漫天铜钱纸鹤齐飞，喜剧效果直接拉满十分！',
      '滚落书案不要紧，路边见着乌黑墨洼记得滚过去喝两口！',
    ],
  },
  ink_heal: {
    mood: 'wisdom',
    lines: [
      '咕嘟吸一口陈年松烟墨洼，墨团瞬间饱胀回血，精神焕发！',
      '遇墨即发！萎缩的墨芯再度丰盈饱满，容光焕发！',
      '好一口浓郁松烟汁，小狸奴脚下底盘瞬间又厚实啦！',
      '吸墨恢复完成，油光水滑，继续大闹书案！',
    ],
  },
  close_save: {
    mood: 'hype',
    lines: [
      '好险！！悬崖勒猫！小狸奴尾巴甩出残影硬是把球拽了回来！',
      '案边半寸惊魂救球！看官们手心都攥出汗来！',
      '这波极限拉回堪称书房漂移神迹，险些就要重开了！',
      '重心歪到九霄云外居然还能救圆，阁下微操实乃一绝！',
      '小狸奴：刚刚只是战略性俯瞰案底风景，绝非失误！',
    ],
  },
  ink_create_bridge: {
    mood: 'hype',
    lines: [
      '好一笔墨竹飞桥！书案沟壑秒变康庄大道，工部尚书直呼内行！',
      '松烟挥毫架虹桥，莫说宋徽宗，连鲁班见了都要借支毛笔！',
      '断崖无路？一笔横架墨竹桥，小狸奴迈着猫步悠哉渡壑！',
      '墨痕落处竹桥生，这手「一笔成案」端的是神仙造化！',
    ],
  },
  ink_create_wind: {
    mood: 'hype',
    lines: [
      '笔锋一转松烟起风！风伯雨师今日暂且下班，全听阁下号令！',
      '落墨生风好自在，若是怀揣宣纸鹤，直接平地飞升！',
      '墨卷清风顺势推，小狸奴红巾猎猎，颇有御风飞行之姿！',
      '一笔勾动书案疾风，吹得前方险关都要退避三舍！',
    ],
  },
  ink_create_barrier: {
    mood: 'wisdom',
    lines: [
      '一弧青瓷墨障立定乾坤！冰面漂移借力折返，妙到毫巅！',
      '画墨为障弹力十足，专治手滑越界与各路不讲理的推墙！',
      '青瓷曲障迎面一弹，小狸奴：本喵这是精准台球走位！',
      '寥寥弧笔筑玉屏，进可反弹借力，退可护猫周全！',
    ],
  },
  ink_create_weight: {
    mood: 'hype',
    lines: [
      '圆墨落处化端砚镇纸，千钧实压机关踏板，咔哒一声好解压！',
      '点墨成镇！这十二斤老坑端石下去，跷跷板都得乖乖低头！',
      '画个圈圈压机关——古有画地为牢，今有画圆镇案！',
      '沉稳端砚从天而降，压枢启关一气呵成，案灵拍案叫绝！',
    ],
  },
  ink_create_trampoline: {
    mood: 'hype',
    lines: [
      '丹墨跃鼓咚然一震！小狸奴腾云驾雾，险些撞上书房房梁！',
      '一折朱砂化春鼓，踩上去直接起飞，高墙深壑皆成浮云！',
      '好个弹跳红鼓！这一跃颇有飞猫过江的架势，落点看准咯！',
      '丹墨成鼓惊四座，咚一声送猫上青云，谁还走寻常路呀！',
    ],
  },
  ink_refill: {
    mood: 'wisdom',
    lines: [
      '遇砚补墨！墨量骤增，又有底气挥毫泼墨大干一场啦！',
      '松烟新续，墨池盈盈——快瞧准前方机枢，再落神来一笔！',
      '咕嘟喝饱松烟墨汁，笔锋润泽饱满，造物灵感直线飙升！',
      '书案墨洼真是及时雨，补墨完毕，且看阁下如何再写奇谋！',
    ],
  },
  ink_undo: {
    mood: 'tease',
    lines: [
      '哗啦洗墨撤回！七成半墨汁原路退回砚台，这买卖不亏！',
      '落笔悔棋乃文人常事，洗去旧墨返还墨量，咱换一笔更妙的！',
      '清风散墨不留痕，退回大半松烟汁，小狸奴假装刚才没画歪！',
      '墨迹化雾归砚池，勤俭持家正是宋代名士风范！',
    ],
  },
  ink_low: {
    mood: 'warn',
    lines: [
      '哎呀砚台见底啦！快寻路边墨洼补墨，或按 Z 洗墨回血！',
      '余墨不多，切莫肆意挥霍！过驿站或滚过墨洼即可续墨！',
      '松烟告急！省着点落笔，或者撤回旧造物回收七成半墨汁！',
      '毛笔快干成枯笔飞白喽，快去前方墨洼蘸两口墨汁罢！',
    ],
  },
};

export class AnlingCommentator {
  private lastEmitTime = 0;
  private lastBucketTimes = new Map<CommentaryBucket, number>();
  private usedIndices = new Map<CommentaryBucket, number>();

  public getTotalLocalLineCount(): number {
    return Object.values(LOCAL_BUCKETS).reduce((acc, b) => acc + b.lines.length, 0);
  }

  public trigger(
    bucket: CommentaryBucket,
    contextSummary: string,
    aiConfig: AiApiConfig,
    emit: (text: string, mood: DanmakuItem['mood']) => void,
    force = false
  ): void {
    const now = performance.now();
    const minGlobalCooldown = force ? 1200 : 4200;
    const minBucketCooldown = force ? 2500 : 8500;

    if (now - this.lastEmitTime < minGlobalCooldown) return;
    const lastB = this.lastBucketTimes.get(bucket) ?? 0;
    if (now - lastB < minBucketCooldown) return;

    this.lastEmitTime = now;
    this.lastBucketTimes.set(bucket, now);

    const pool = LOCAL_BUCKETS[bucket];
    const idx = this.usedIndices.get(bucket) ?? Math.floor(Math.random() * pool.lines.length);
    const localLine = pool.lines[idx % pool.lines.length];
    this.usedIndices.set(bucket, idx + 1);

    // Emit immediate crisp local line (zero latency!) or try optional API enhancement
    if (aiConfig.enabled && aiConfig.apiKey.trim() && aiConfig.endpoint.trim()) {
      this.fetchApiComment(bucket, contextSummary, aiConfig)
        .then((apiText) => emit(apiText || localLine, pool.mood))
        .catch(() => emit(localLine, pool.mood));
    } else {
      emit(localLine, pool.mood);
    }
  }

  private async fetchApiComment(
    bucket: CommentaryBucket,
    contextSummary: string,
    cfg: AiApiConfig
  ): Promise<string | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const resp = await fetch(cfg.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        body: JSON.stringify({
          model: cfg.model || 'gpt-4o-mini',
          max_tokens: 48,
          temperature: 0.9,
          messages: [
            {
              role: 'system',
              content:
                '你是宋明文房3D滚球游戏《滚墨惊案》的AI案灵毒舌评书官。请用融合宋代话本与现代幽默的一句话朱批（不超过24个汉字）吐槽或喝彩玩家当前表现（包括「一笔成案」造物与滚球状态），不要加引号。',
            },
            {
              role: 'user',
              content: `事件类型：${bucket}；实时状态：${contextSummary}`,
            },
          ],
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!resp.ok) return null;
      const data = await resp.json();
      const text = (data?.choices?.[0]?.message?.content ?? '').trim().replace(/^["「]|["」]$/g, '');
      return text.length >= 6 && text.length <= 42 ? text : null;
    } catch {
      clearTimeout(timer);
      return null;
    }
  }
}
