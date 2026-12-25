"""修正钢琴曲库中的节拍对齐问题。

背景：
  1. scale-c   —— 下行音阶末尾音符跨小节线（下行段 9 拍挤进 8 拍的小节结构）；
  2. laputa    —— 原按 3/4 标注但旋律实为 4/4，导致每小节多出 1 拍、旋律与伴奏错位；
  3. turkish   —— 原按 2/4 标注，但主题写成 3/4 的节奏（每小节多 1 拍），需按
                  莫扎特 K.331 主题的标准节奏「四分+二分」重排右手，左手每小节补齐。
"""
import io
import sys

PATH = 'piano-songs.js'

REPLACEMENTS = [
    # ---------- scale-c ----------
    (
        """      seq(0,'C4 D4 E4 F4 G4 A4 B4 C5'), seq(8,'C5 B4 A4 G4 F4 E4 D4 C4:2'),
      seq(18,'E4 G4 C5 E5 C5 G4 E4 C4'), seq(26,'F4 A4 C5 F5 C5 A4 F4 C4'),
      seq(34,'G4 B4 D5 G5 D5 B4 G4 D4')),
    lh: track(
      seq(0,'C3:4 G3:4'), seq(8,'C3:4 G2:4 G2:2'),
      seq(18,'C3:4 F3:4'), seq(26,'C3:4 G3:4'), seq(34,'G2:4 C3:4'))""",
        """      seq(0,'C4 D4 E4 F4 G4 A4 B4 C5'), seq(8,'C5 B4 A4 G4 F4 E4 D4 C4'),
      seq(16,'E4 G4 C5 E5 C5 G4 E4 C4'), seq(24,'F4 A4 C5 F5 C5 A4 F4 C4'),
      seq(32,'G4 B4 D5 G5 D5 B4 G4 D4')),
    lh: track(
      seq(0,'C3:4 G3:4'), seq(8,'C3:4 G2:4'),
      seq(16,'C3:4 F3:4'), seq(24,'C3:4 G3:4'), seq(32,'G2:4 C3:4'))""",
    ),
    # ---------- laputa（3/4 → 4/4，步进同步改为 4 拍） ----------
    (
        """    id:'laputa', name:'天空之城', origin:'教学简化改编 · 3/4 主歌 + 副歌', tier:2, bpm:84, beatsPerBar:3, key:'A小',
    rh: track(
      seq(0,'A4 B4 C5:1.5 B4:0.5'), seq(3,'C5 E5 B4:2'),
      seq(6,'A4 B4 C5:1.5 B4:0.5'), seq(9,'C5 F5 E5:2'),
      seq(12,'A4 B4 C5:1.5 B4:0.5'), seq(15,'C5 E5 B4:2'),
      seq(18,'A4 B4 C5:1.5 B4:0.5'), seq(21,'C5 D5 E5:2'),
      seq(24,'E5:1.5 D5:0.5 -'), seq(27,'C5:2 -'),
      seq(30,'B4:1.5 A4:0.5 -'), seq(33,'G4:2 -'),
      seq(36,'A4 B4 C5:1.5 B4:0.5'), seq(39,'C5 E5 B4:2'),
      seq(42,'A4 B4 C5:1.5 B4:0.5'), seq(45,'C5 D5 E5:2')),
    lh: track(
      seq(0,'A2:3'), seq(3,'E3:3'), seq(6,'F2:3'), seq(9,'C3:3'),
      seq(12,'D3:3'), seq(15,'A2:3'), seq(18,'D3:3'), seq(21,'E3:3'),
      seq(24,'A2:3'), seq(27,'E3:3'), seq(30,'A2:3'), seq(33,'E3:3'),
      seq(36,'A2:3'), seq(39,'E3:3'), seq(42,'F2:3'), seq(45,'C3:3'))""",
        """    id:'laputa', name:'天空之城', origin:'教学简化改编 · 4/4 主歌 + 副歌', tier:2, bpm:84, beatsPerBar:4, key:'A小',
    rh: track(
      seq(0,'A4 B4 C5:1.5 B4:0.5'), seq(4,'C5 E5 B4:2'),
      seq(8,'A4 B4 C5:1.5 B4:0.5'), seq(12,'C5 F5 E5:2'),
      seq(16,'A4 B4 C5:1.5 B4:0.5'), seq(20,'C5 E5 B4:2'),
      seq(24,'A4 B4 C5:1.5 B4:0.5'), seq(28,'C5 D5 E5:2'),
      seq(32,'E5:1.5 D5:0.5 -'), seq(36,'C5:2 -'),
      seq(40,'B4:1.5 A4:0.5 -'), seq(44,'G4:2 -'),
      seq(48,'A4 B4 C5:1.5 B4:0.5'), seq(52,'C5 E5 B4:2'),
      seq(56,'A4 B4 C5:1.5 B4:0.5'), seq(60,'C5 D5 E5:2')),
    lh: track(
      seq(0,'A2:4'), seq(4,'E3:4'), seq(8,'F2:4'), seq(12,'C3:4'),
      seq(16,'D3:4'), seq(20,'A2:4'), seq(24,'D3:4'), seq(28,'E3:4'),
      seq(32,'A2:4'), seq(36,'E3:4'), seq(40,'A2:4'), seq(44,'E3:4'),
      seq(48,'A2:4'), seq(52,'E3:4'), seq(56,'F2:4'), seq(60,'C3:4'))""",
    ),
    # ---------- turkish（按 2/4 标准节奏重排） ----------
    (
        """    id:'turkish', name:'土耳其进行曲', origin:'经典钢琴 · 莫扎特 K.331 主题', cat:'经典钢琴曲', tier:3, bpm:112, beatsPerBar:2, key:'A小',
    rh: track(
      seq(0,'B4:0.5 A4:0.5 G#4 A4'), seq(2,'C5:2'),
      seq(4,'B4:0.5 A4:0.5 G#4 A4'), seq(6,'E5:2'),
      seq(8,'D5:0.5 C5:0.5 B4 C5'), seq(10,'A4:2'),
      seq(12,'C#5:0.5 D5:0.5 E5:0.5 D5:0.5 C#5 D5'), seq(14,'E5:2'),
      seq(16,'B4:0.5 A4:0.5 G#4 A4'), seq(18,'C5:2'),
      seq(20,'B4:0.5 A4:0.5 G#4 A4'), seq(22,'E5:2'),
      seq(24,'D5:0.5 C5:0.5 B4 C5'), seq(26,'A4:2'),
      seq(28,'C#5:0.5 D5:0.5 E5:0.5 D5:0.5 C#5 D5'), seq(30,'E5:2'),
      seq(32,'A4:2 C#5:2'), seq(36,'E5:2'), seq(38,'A4:2')),
    lh: track(
      seq(0,'A2:0.5 E3:0.5 A2:2'), seq(4,'A2:0.5 E3:0.5 A2:2'),
      seq(8,'F2:0.5 C3:0.5 F2:2'), seq(12,'E2:0.5 B2:0.5 E3:2'),
      seq(16,'A2:0.5 E3:0.5 A2:2'), seq(20,'A2:0.5 E3:0.5 A2:2'),
      seq(24,'F2:0.5 C3:0.5 F2:2'), seq(28,'E2:0.5 B2:0.5 E3:2'),
      seq(32,'A2:0.5 E3:0.5 A2:2'), seq(36,'A2:0.5 C#3:0.5 E3:2'))""",
        """    id:'turkish', name:'土耳其进行曲', origin:'经典钢琴 · 莫扎特 K.331 主题 · 完整 16 小节', cat:'经典钢琴曲', tier:3, bpm:112, beatsPerBar:2, key:'A小',
    rh: track(
      seq(0,'B4:0.5 A4:0.5 G#4:0.5 A4:0.5'), seq(2,'C5:2'),
      seq(4,'B4:0.5 A4:0.5 G#4:0.5 A4:0.5'), seq(6,'E5:2'),
      seq(8,'D5:0.5 C5:0.5 B4:0.5 C5:0.5'), seq(10,'A4:2'),
      seq(12,'C#5:0.5 D5:0.5 E5:0.5 D5:0.5'), seq(14,'C#5:0.5 D5:0.5 E5:1'),
      seq(16,'B4:0.5 A4:0.5 G#4:0.5 A4:0.5'), seq(18,'C5:2'),
      seq(20,'B4:0.5 A4:0.5 G#4:0.5 A4:0.5'), seq(22,'E5:2'),
      seq(24,'D5:0.5 C5:0.5 B4:0.5 C5:0.5'), seq(26,'A4:2'),
      seq(28,'C#5:0.5 D5:0.5 E5:0.5 D5:0.5'), seq(30,'C#5:0.5 D5:0.5 E5:1'),
      seq(32,'A4:2 C#5:2'), seq(36,'E5:2'), seq(38,'A4:2')),
    lh: track(
      seq(0,'A2:1.5 E3:0.5'), seq(2,'A2:2'),
      seq(4,'A2:1.5 E3:0.5'), seq(6,'A2:2'),
      seq(8,'F2:1.5 C3:0.5'), seq(10,'F2:2'),
      seq(12,'E2:1.5 B2:0.5'), seq(14,'E3:2'),
      seq(16,'A2:1.5 E3:0.5'), seq(18,'A2:2'),
      seq(20,'A2:1.5 E3:0.5'), seq(22,'A2:2'),
      seq(24,'F2:1.5 C3:0.5'), seq(26,'F2:2'),
      seq(28,'E2:1.5 B2:0.5'), seq(30,'E3:2'),
      seq(32,'A2:2'), seq(34,'A2:2'), seq(36,'E3:2'), seq(38,'A2:2'))""",
    ),
]


def main():
    src = io.open(PATH, encoding='utf-8', newline='').read()
    ok = fail = 0
    for old, new in REPLACEMENTS:
        done = False
        for cand_old, cand_new in ((old, new),
                                   (old.replace('\n', '\r\n'), new.replace('\n', '\r\n'))):
            if cand_old in src:
                src = src.replace(cand_old, cand_new, 1)
                done = True
                break
        print(('OK   ' if done else 'FAIL '), old.strip().splitlines()[0][:70])
        ok += 1 if done else 0
        fail += 0 if done else 1
    io.open(PATH, 'w', encoding='utf-8', newline='').write(src)
    print('\n成功 %d, 失败 %d' % (ok, fail))
    return 1 if fail else 0


if __name__ == '__main__':
    sys.exit(main())
