"""把钢琴曲库中剩余的流行曲目扩展为「主歌 + 副歌 + 再现」完整结构。

用脚本做替换的原因：piano-songs.js 内混有 LF / CRLF 行尾，字符串直改容易匹配失败。
"""
import io
import re
import sys

PATH = 'piano-songs.js'

REPLACEMENTS = [
    # ---------- 稻香 ----------
    (
        """    id:'daoxiang', name:'稻香', origin:'流行音乐 · 教学简化改编片段', cat:'流行音乐', tier:2, bpm:100, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'G4 G4 G4 E4'), seq(4,'D4 C4 D4:2'),
      seq(8,'E4 E4 E4 D4'), seq(12,'C4 D4 E4:2'),
      seq(16,'G4 G4 A4 G4'), seq(20,'E4 D4 C4 D4'),
      seq(24,'E4 G4 E4 D4'), seq(28,'C4:4')),
    lh: track(
      seq(0,'C3:2 G3:2'), seq(4,'G2:2 D3:2'), seq(8,'A2:2 E3:2'), seq(12,'F2:2 C3:2'),
      seq(16,'C3:2 G3:2'), seq(20,'F2:2 C3:2'), seq(24,'G2:2 D3:2'), seq(28,'C3:2 G3:2'))""",
        """    id:'daoxiang', name:'稻香', origin:'流行音乐 · 教学简化改编（主歌+副歌两段）', cat:'流行音乐', tier:2, bpm:100, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'G4 G4 G4 E4'), seq(4,'D4 C4 D4:2'),
      seq(8,'E4 E4 E4 D4'), seq(12,'C4 D4 E4:2'),
      seq(16,'G4 G4 A4 G4'), seq(20,'E4 D4 C4 D4'),
      seq(24,'E4 G4 E4 D4'), seq(28,'C4:4'),
      seq(32,'A4 A4 G4 E4'), seq(36,'F4 E4 D4:2'),
      seq(40,'E4 E4 F4 E4'), seq(44,'D4 C4 D4:2'),
      seq(48,'G4 G4 A4 B4'), seq(52,'A4 G4 E4 D4'),
      seq(56,'F4 A4 G4 E4'), seq(60,'C4:4'),
      seq(64,'G4 G4 G4 E4'), seq(68,'D4 C4 D4:2'),
      seq(72,'E4 E4 E4 D4'), seq(76,'C4 D4 E4:2'),
      seq(80,'G4 G4 A4 G4'), seq(84,'E4 D4 C4 D4'),
      seq(88,'E4 G4 E4 D4'), seq(92,'C4:4')),
    lh: track(
      seq(0,'C3:2 G3:2'), seq(4,'G2:2 D3:2'), seq(8,'A2:2 E3:2'), seq(12,'F2:2 C3:2'),
      seq(16,'C3:2 G3:2'), seq(20,'F2:2 C3:2'), seq(24,'G2:2 D3:2'), seq(28,'G2:2 C3:2'),
      seq(32,'F2:2 C3:2'), seq(36,'C3:2 G3:2'), seq(40,'A2:2 E3:2'), seq(44,'F2:2 C3:2'),
      seq(48,'C3:2 G3:2'), seq(52,'C3:2 G3:2'), seq(56,'F2:2 C3:2'), seq(60,'G2:2 C3:2'),
      seq(64,'C3:2 G3:2'), seq(68,'G2:2 D3:2'), seq(72,'A2:2 E3:2'), seq(76,'F2:2 C3:2'),
      seq(80,'C3:2 G3:2'), seq(84,'F2:2 C3:2'), seq(88,'G2:2 D3:2'), seq(92,'G2:2 C3:2'))""",
    ),
    # ---------- 平凡之路 ----------
    (
        """    id:'pingfan', name:'平凡之路', origin:'流行音乐 · 教学简化改编片段', cat:'流行音乐', tier:2, bpm:84, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'C4 C4 C4 D4'), seq(4,'E4 G4 E4:2'),
      seq(8,'D4 D4 D4 C4'), seq(12,'A3 C4 D4:2'),
      seq(16,'E4 E4 G4 A4'), seq(20,'G4 E4 D4:2'),
      seq(24,'C4 D4 E4 G4'), seq(28,'E4:4')),
    lh: track(
      seq(0,'C3:2 G3:2'), seq(4,'A2:2 E3:2'), seq(8,'F2:2 C3:2'), seq(12,'G2:2 D3:2'),
      seq(16,'C3:2 G3:2'), seq(20,'A2:2 E3:2'), seq(24,'F2:2 C3:2'), seq(28,'G2:2 C3:2'))""",
        """    id:'pingfan', name:'平凡之路', origin:'流行音乐 · 教学简化改编（主歌+副歌两段）', cat:'流行音乐', tier:2, bpm:84, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'C4 C4 C4 D4'), seq(4,'E4 G4 E4:2'),
      seq(8,'D4 D4 D4 C4'), seq(12,'A3 C4 D4:2'),
      seq(16,'E4 E4 G4 A4'), seq(20,'G4 E4 D4:2'),
      seq(24,'C4 D4 E4 G4'), seq(28,'E4:4'),
      seq(32,'G4 A4 B4 C5'), seq(36,'B4 A4 G4:2'),
      seq(40,'A4 B4 C5 D5'), seq(44,'C5 B4 A4:2'),
      seq(48,'G4 A4 B4 C5'), seq(52,'D5 C5 B4 A4'),
      seq(56,'G4 E4 D4 C4'), seq(60,'D4:4'),
      seq(64,'C4 C4 C4 D4'), seq(68,'E4 G4 E4:2'),
      seq(72,'D4 D4 D4 C4'), seq(76,'A3 C4 D4:2'),
      seq(80,'E4 E4 G4 A4'), seq(84,'G4 E4 D4:2'),
      seq(88,'C4 D4 E4 G4'), seq(92,'E4:4')),
    lh: track(
      seq(0,'C3:2 G3:2'), seq(4,'A2:2 E3:2'), seq(8,'F2:2 C3:2'), seq(12,'G2:2 D3:2'),
      seq(16,'A2:2 E3:2'), seq(20,'C3:2 G3:2'), seq(24,'F2:2 C3:2'), seq(28,'G2:2 C3:2'),
      seq(32,'C3:2 G3:2'), seq(36,'A2:2 E3:2'), seq(40,'F2:2 C3:2'), seq(44,'G2:2 D3:2'),
      seq(48,'C3:2 G3:2'), seq(52,'A2:2 E3:2'), seq(56,'F2:2 C3:2'), seq(60,'G2:2 C3:2'),
      seq(64,'C3:2 G3:2'), seq(68,'A2:2 E3:2'), seq(72,'F2:2 C3:2'), seq(76,'G2:2 D3:2'),
      seq(80,'C3:2 G3:2'), seq(84,'A2:2 E3:2'), seq(88,'F2:2 C3:2'), seq(92,'G2:2 D3:2'))""",
    ),
    # ---------- 起风了 ----------
    (
        """    id:'qifeng', name:'起风了', origin:'流行音乐 · 教学简化改编片段', cat:'流行音乐', tier:3, bpm:88, beatsPerBar:4, key:'A小',
    rh: track(
      seq(0,'E4 D4 C4 D4'), seq(4,'E4 G4 E4:2'),
      seq(8,'D4 C4 A3 C4'), seq(12,'D4 E4 D4:2'),
      seq(16,'E4 G4 A4 G4'), seq(20,'E4 D4 C4:2'),
      seq(24,'D4 E4 G4 E4'), seq(28,'D4:4')),
    lh: track(
      seq(0,'A2:2 E3:2'), seq(4,'F2:2 C3:2'), seq(8,'C3:2 G3:2'), seq(12,'G2:2 D3:2'),
      seq(16,'A2:2 E3:2'), seq(20,'F2:2 C3:2'), seq(24,'D3:2 A3:2'), seq(28,'E3:2 A3:2'))""",
        """    id:'qifeng', name:'起风了', origin:'流行音乐 · 教学简化改编（主歌+副歌两段）', cat:'流行音乐', tier:3, bpm:88, beatsPerBar:4, key:'A小',
    rh: track(
      seq(0,'E4 D4 C4 D4'), seq(4,'E4 G4 E4:2'),
      seq(8,'D4 C4 A3 C4'), seq(12,'D4 E4 D4:2'),
      seq(16,'E4 G4 A4 G4'), seq(20,'E4 D4 C4:2'),
      seq(24,'D4 E4 G4 E4'), seq(28,'D4:4'),
      seq(32,'A4 B4 C5 B4'), seq(36,'A4 G4 A4:2'),
      seq(40,'G4 A4 B4 A4'), seq(44,'G4 E4 G4:2'),
      seq(48,'A4 C5 B4 A4'), seq(52,'G4 E4 D4 E4'),
      seq(56,'D4 E4 G4 A4'), seq(60,'A4:4'),
      seq(64,'E4 D4 C4 D4'), seq(68,'E4 G4 E4:2'),
      seq(72,'D4 C4 A3 C4'), seq(76,'D4 E4 D4:2'),
      seq(80,'E4 G4 A4 G4'), seq(84,'E4 D4 C4:2'),
      seq(88,'D4 E4 G4 E4'), seq(92,'D4:4')),
    lh: track(
      seq(0,'A2:2 E3:2'), seq(4,'F2:2 C3:2'), seq(8,'C3:2 G3:2'), seq(12,'G2:2 D3:2'),
      seq(16,'A2:2 E3:2'), seq(20,'F2:2 C3:2'), seq(24,'D3:2 A3:2'), seq(28,'E3:2 A3:2'),
      seq(32,'A2:2 E3:2'), seq(36,'A2:2 E3:2'), seq(40,'C3:2 G3:2'), seq(44,'E3:2 A3:2'),
      seq(48,'A2:2 E3:2'), seq(52,'F2:2 C3:2'), seq(56,'D3:2 A3:2'), seq(60,'E3:2 A3:2'),
      seq(64,'A2:2 E3:2'), seq(68,'F2:2 C3:2'), seq(72,'C3:2 G3:2'), seq(76,'G2:2 D3:2'),
      seq(80,'A2:2 E3:2'), seq(84,'F2:2 C3:2'), seq(88,'D3:2 A3:2'), seq(92,'E3:2 A3:2'))""",
    ),
    # ---------- 夜的钢琴曲五 ----------
    (
        """    id:'yede', name:'夜的钢琴曲五', origin:'流行音乐 · 教学简化改编片段', cat:'流行音乐', tier:3, bpm:72, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'E5 D5 C5 G4'), seq(4,'A4 G4 E4 G4'),
      seq(8,'F4 E4 D4 C4'), seq(12,'D4 E4 C4:2'),
      seq(16,'E5 D5 C5 G4'), seq(20,'A4 G4 E4 G4'),
      seq(24,'F4 G4 A4 G4'), seq(28,'E4:4')),
    lh: track(
      seq(0,'C3:2 G3:2'), seq(4,'A2:2 E3:2'), seq(8,'F2:2 C3:2'), seq(12,'G2:2 D3:2'),
      seq(16,'C3:2 G3:2'), seq(20,'A2:2 E3:2'), seq(24,'F2:2 C3:2'), seq(28,'G2:2 C3:2'))""",
        """    id:'yede', name:'夜的钢琴曲五', origin:'流行音乐 · 教学简化改编（主歌+副歌两段）', cat:'流行音乐', tier:3, bpm:72, beatsPerBar:4, key:'C',
    rh: track(
      seq(0,'E5 D5 C5 G4'), seq(4,'A4 G4 E4 G4'),
      seq(8,'F4 E4 D4 C4'), seq(12,'D4 E4 C4:2'),
      seq(16,'E5 D5 C5 G4'), seq(20,'A4 G4 E4 G4'),
      seq(24,'F4 G4 A4 G4'), seq(28,'E4:4'),
      seq(32,'C5 B4 A4 G4'), seq(36,'F4 G4 A4 B4'),
      seq(40,'C5:2 A4:2'), seq(44,'G4 E4 G4:2'),
      seq(48,'F4 G4 A4 G4'), seq(52,'E4 G4 E4:2'),
      seq(56,'D4 E4 F4 G4'), seq(60,'C4:4'),
      seq(64,'E5 D5 C5 G4'), seq(68,'A4 G4 E4 G4'),
      seq(72,'F4 E4 D4 C4'), seq(76,'D4 E4 C4:2'),
      seq(80,'E5 D5 C5 G4'), seq(84,'A4 G4 E4 G4'),
      seq(88,'F4 G4 A4 G4'), seq(92,'E4:4')),
    lh: track(
      seq(0,'C3:2 G3:2'), seq(4,'A2:2 E3:2'), seq(8,'F2:2 C3:2'), seq(12,'G2:2 D3:2'),
      seq(16,'C3:2 G3:2'), seq(20,'A2:2 E3:2'), seq(24,'F2:2 C3:2'), seq(28,'G2:2 C3:2'),
      seq(32,'C3:2 G3:2'), seq(36,'F2:2 C3:2'), seq(40,'C3:2 G3:2'), seq(44,'G2:2 D3:2'),
      seq(48,'C3:2 G3:2'), seq(52,'A2:2 E3:2'), seq(56,'F2:2 C3:2'), seq(60,'G2:2 C3:2'),
      seq(64,'C3:2 G3:2'), seq(68,'A2:2 E3:2'), seq(72,'F2:2 C3:2'), seq(76,'G2:2 D3:2'),
      seq(80,'C3:2 G3:2'), seq(84,'A2:2 E3:2'), seq(88,'F2:2 C3:2'), seq(92,'G2:2 C3:2'))""",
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
        if done:
            ok += 1
            print('OK   ', old.split("id:'")[1].split("'")[0])
        else:
            fail += 1
            print('FAIL ', old.split("id:'")[1].split("'")[0])
    io.open(PATH, 'w', encoding='utf-8', newline='').write(src)
    print('\n成功 %d, 失败 %d' % (ok, fail))
    return 1 if fail else 0


if __name__ == '__main__':
    sys.exit(main())
