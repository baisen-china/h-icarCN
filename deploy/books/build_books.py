#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""读书角构建脚本
把 C:/c/友情链接/ 的电子书复制到 docs/books/，EPUB 预转换为自包含 HTML，
生成书目数据 books.js。PDF 直接由浏览器原生阅读，无需转换。
"""
import os, re, io, sys, json, shutil, zipfile, base64
from urllib.parse import unquote

SRC = r'C:/c/友情链接'
ROOT = r'C:/c/manhole-app'
DST = os.path.join(ROOT, 'docs', 'books')
FILES_DIR = os.path.join(DST, 'files')
HTML_DIR = os.path.join(DST, 'html')

# 书名/作者/语言/分类元数据（按原始文件名精确匹配）
META = {
 '01苏东坡传-林语堂.epub': ('苏东坡传', '林语堂', '中文', '人文历史'),
 '02毛泽东选集第一卷.pdf': ('毛泽东选集 第一卷', '毛泽东', '中文', '政治经典'),
 '03毛泽东选集第二卷.pdf': ('毛泽东选集 第二卷', '毛泽东', '中文', '政治经典'),
 '04毛泽东选集第三卷.pdf': ('毛泽东选集 第三卷', '毛泽东', '中文', '政治经典'),
 '05毛泽东选集第四卷.pdf': ('毛泽东选集 第四卷', '毛泽东', '中文', '政治经典'),
 '06邓小平文选 (全3卷) (邓小平) ().azw3': ('邓小平文选（全3卷）', '邓小平', '中文', '政治经典'),
 '06邓小平文选 (全3卷) (邓小平) ().epub': ('邓小平文选（全3卷）', '邓小平', '中文', '政治经典'),
 'Flipped 怦然心动(英文版）.pdf': ('Flipped 怦然心动', 'Wendelin Van Draanen', '英文', '外国文学'),
 'Flipped 怦然心动(中文版）.pdf': ('怦然心动', '温德琳·范·德莱恩', '中文', '外国文学'),
 'HarryPotter英文版合集（高清PDF）.pdf': ('哈利·波特英文版合集', 'J.K. Rowling', '英文', '外国文学'),
 'Howl(哈尔的移动城堡英文版小说).pdf': ("Howl's Moving Castle", 'Diana Wynne Jones', '英文', '外国文学'),
 'Howl(哈尔的移动城堡中文版小说).pdf': ('哈尔的移动城堡', '黛安娜·温尼·琼斯', '中文', '外国文学'),
 "J. K. Rowling - Harry Potter and the Sorcerer's Stone (1999).pdf": ("Harry Potter and the Sorcerer's Stone", 'J.K. Rowling', '英文', '外国文学'),
 "J. K. Rowling - Harry Potter and the Sorcerer's Stone (1999)中文版.pdf": ('哈利·波特与魔法石', 'J.K. Rowling', '中文', '外国文学'),
 '阿加莎克里斯蒂经典之作—尼罗河上的惨案(完美英.pdf': ('Death on the Nile', 'Agatha Christie', '英文', '悬疑推理'),
 '阿加莎克里斯蒂经典之作—尼罗河上的惨案(中文版).pdf': ('尼罗河上的惨案', '阿加莎·克里斯蒂', '中文', '悬疑推理'),
 '巴黎圣母院英文版.pdf': ('Notre-Dame de Paris', 'Victor Hugo', '英文', '外国文学'),
 '百年孤独_英文版.pdf': ('One Hundred Years of Solitude', 'Gabriel García Márquez', '英文', '外国文学'),
 '百年孤独_中文版.pdf': ('百年孤独', '加西亚·马尔克斯', '中文', '外国文学'),
 '达·芬奇密码.The.Da.Vinci.Code.Dan.Brown.英文文字版.epub': ('The Da Vinci Code', 'Dan Brown', '英文', '悬疑推理'),
 '德伯家的苔丝英文版.pdf': ("Tess of the d'Urbervilles", 'Thomas Hardy', '英文', '外国文学'),
 '福尔摩斯全集VI.归来记(英文版)': ('The Return of Sherlock Holmes', 'Arthur Conan Doyle', '英文', '悬疑推理'),
 '海底两万里英文版.pdf': ('Twenty Thousand Leagues Under the Sea', 'Jules Verne', '英文', '外国文学'),
 '呼啸山庄英文版.epub': ('Wuthering Heights', 'Emily Brontë', '英文', '外国文学'),
 '简爱英文版.pdf': ('Jane Eyre', 'Charlotte Brontë', '英文', '外国文学'),
 '教父英文版 The Godfather.pdf': ('The Godfather', 'Mario Puzo', '英文', '外国文学'),
 '荆棘鸟英文版.pdf': ('The Thorn Birds', 'Colleen McCullough', '英文', '外国文学'),
 '老人与海英文版.pdf': ('The Old Man and the Sea', 'Ernest Hemingway', '英文', '外国文学'),
 '老人与海中文版.pdf': ('老人与海', '海明威', '中文', '外国文学'),
 '了不起的盖茨比（英文版）.pdf': ('The Great Gatsby', 'F. Scott Fitzgerald', '英文', '外国文学'),
 '了不起的盖茨比（中文版）.pdf': ('了不起的盖茨比', '菲茨杰拉德', '中文', '外国文学'),
 '鲁宾逊漂流记英文版.pdf': ('Robinson Crusoe', 'Daniel Defoe', '英文', '外国文学'),
 '乱世佳人英文版.pdf': ('Gone with the Wind', 'Margaret Mitchell', '英文', '外国文学'),
 '麦田里的守望者英文版.pdf': ('The Catcher in the Rye', 'J.D. Salinger', '英文', '外国文学'),
 '麦田里的守望者中文版.pdf': ('麦田里的守望者', '塞林格', '中文', '外国文学'),
 '名利场英文版.pdf': ('Vanity Fair', 'William Makepeace Thackeray', '英文', '外国文学'),
 '挪威的森林英文版.pdf': ('Norwegian Wood', 'Haruki Murakami', '英文', '外国文学'),
 '汤姆索亚历险记英文版.pdf': ('The Adventures of Tom Sawyer', 'Mark Twain', '英文', '外国文学'),
 '汤姆索亚历险记中文版.pdf': ('汤姆·索亚历险记', '马克·吐温', '中文', '外国文学'),
 '英文原版The Lord Of The Rings《魔戒英文版》.pdf': ('The Lord of the Rings', 'J.R.R. Tolkien', '英文', '外国文学'),
 '原版小说：【呼啸山庄】.pdf': ('Wuthering Heights', 'Emily Brontë', '英文', '外国文学'),
 '原版小说：【呼啸山庄】中文版.pdf': ('呼啸山庄', '艾米莉·勃朗特', '中文', '外国文学'),
 '原版小说：oliver twist(雾都孤儿(孤星血泪)).pdf': ('Oliver Twist', 'Charles Dickens', '英文', '外国文学'),
 '罪与罚英文版.pdf': ('Crime and Punishment', 'Fyodor Dostoevsky', '英文', '外国文学'),
}

# 排序：文件名的自然顺序（前面带 01/02 排在前面，其余按名称）
def sort_key(name):
    m = re.match(r'^(\d+)', name)
    return (0, int(m.group(1))) if m else (1, name)

def log(*a):
    print(*a, flush=True)

def normpath(p):
    parts = []
    for seg in p.replace('\\', '/').split('/'):
        if seg in ('', '.'): continue
        if seg == '..':
            if parts: parts.pop()
        else: parts.append(seg)
    return '/'.join(parts)

def epub_to_html(src_path, out_path, title):
    """把 EPUB 按 spine 顺序拼成单个自包含 HTML（图片内联 base64）"""
    z = zipfile.ZipFile(src_path)
    names = z.namelist()
    cont_name = next((n for n in names if n.lower().endswith('container.xml')), None)
    if not cont_name:
        raise RuntimeError('缺少 container.xml')
    cont = z.read(cont_name).decode('utf-8', 'ignore')
    m = re.search(r'full-path="([^"]+\.opf)"', cont, re.I)
    if not m:
        raise RuntimeError('container.xml 未找到 opf')
    opf_path = normpath(unquote(m.group(1)))
    opf = z.read(opf_path).decode('utf-8', 'ignore')
    base_dir = os.path.dirname(opf_path)

    # manifest: id -> (href, media-type)；href 相对 opf 目录，需拼 base_dir
    # 兼容 <item> 与 <opf:item> 两种命名空间写法
    manifest = {}
    for tag in re.findall(r'<(?:opf:)?item\b[^>]*>', opf, re.I):
        im = re.search(r'\bid="([^"]+)"', tag)
        hm = re.search(r'\bhref="([^"]+)"', tag)
        tm = re.search(r'\bmedia-type="([^"]+)"', tag)
        if im and hm:
            href = normpath(os.path.join(base_dir, unquote(hm.group(1))))
            manifest[im.group(1)] = (href, (tm.group(1) if tm else ''))

    # spine 顺序
    sm = re.search(r'<(?:opf:)?spine\b[^>]*>(.*?)</(?:opf:)?spine>', opf, re.S | re.I)
    ids = re.findall(r'<(?:opf:)?itemref\b[^>]*\bidref="([^"]+)"', sm.group(1), re.I) if sm else []
    if not ids:
        ids = [k for k, (h, mt) in manifest.items() if re.search(r'\.x?html$', h, re.I)]

    # 内联图片
    img_re = re.compile(r'\.(png|jpe?g|gif|svg|webp)$', re.I)
    mime_map = {'jpg': 'image/jpeg', 'jpeg': 'image/jpeg', 'png': 'image/png',
                'gif': 'image/gif', 'svg': 'image/svg+xml', 'webp': 'image/webp'}
    imgs = {}
    for n in names:
        if img_re.search(n):
            try:
                ext = n.rsplit('.', 1)[-1].lower()
                imgs[normpath(n)] = 'data:%s;base64,%s' % (
                    mime_map.get(ext, 'image/png'),
                    base64.b64encode(z.read(n)).decode('ascii'))
            except Exception:
                pass
    log('  内联图片 %d 张' % len(imgs))

    def inline_attrs(fragment, chapter_path):
        def repl_src(mm):
            val = mm.group(2)
            if val.startswith('data:') or val.startswith('http'): return mm.group(0)
            p = normpath(os.path.join(os.path.dirname(chapter_path), unquote(val.split('#')[0])))
            if p in imgs: return mm.group(1) + imgs[p] + mm.group(3)
            # 兜底：按文件名匹配
            tail = os.path.basename(p)
            for k, v in imgs.items():
                if k.endswith(tail): return mm.group(1) + v + mm.group(3)
            return mm.group(0)
        # src="..." / src='...'
        fragment = re.sub(r'\bsrc\s*=\s*(["\'])([^"\']*)\1',
                          lambda mm: 'src="%s"' % inline_one(mm.group(2), chapter_path), fragment)
        fragment = re.sub(r'\bxlink:href\s*=\s*(["\'])([^"\']*)\1',
                          lambda mm: 'xlink:href="%s"' % inline_one(mm.group(2), chapter_path), fragment)
        return fragment

    def inline_one(val, chapter_path):
        if val.startswith('data:') or val.startswith('http'): return val
        p = normpath(os.path.join(os.path.dirname(chapter_path), unquote(val.split('#')[0])))
        if p in imgs: return imgs[p]
        tail = os.path.basename(p)
        for k, v in imgs.items():
            if k.endswith(tail): return v
        return val

    # CSS
    css_parts = []
    for k, (href, mt) in manifest.items():
        if 'css' in (mt or '').lower() or href.lower().endswith('.css'):
            try:
                css_parts.append(z.read(href).decode('utf-8', 'ignore'))
            except Exception:
                pass

    # 章节
    sections = []
    seen = set()
    for idref in ids:
        if idref not in manifest: continue
        href, mt = manifest[idref]
        if not re.search(r'\.x?html$', href, re.I): continue
        if href in seen: continue
        seen.add(href)
        try:
            raw = z.read(href).decode('utf-8', 'ignore')
        except Exception:
            continue
        bm = re.search(r'<body\b[^>]*>(.*?)</body>', raw, re.S | re.I)
        body = bm.group(1) if bm else raw
        body = inline_attrs(body, href)
        sections.append(body)
    log('  合并章节 %d 个' % len(sections))

    css = '\n'.join(css_parts)
    css = re.sub(r'url\(["\']?([^\)"\']+)["\']?\)', lambda mm: 'url()', css)  # 丢弃无法解析的资源引用
    out = '''<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8">
<script src="/track.js" async></script>
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>%s</title>
<style>
html{background:#f7f5f0}body{margin:0 auto;max-width:820px;padding:28px 22px 80px;background:#fff;
color:#2b2b2b;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",Georgia,serif;
font-size:18px;line-height:1.95;-webkit-text-size-adjust:100%%}
img{max-width:100%%;height:auto}h1,h2,h3{line-height:1.5}p{margin:0 0 1em}
a{color:#8b5a2b}table{max-width:100%%}
@media(max-width:600px){body{font-size:17px;padding:18px 16px 60px}}
%s
</style></head><body>
%s
</body></html>''' % (escape(title), css, '\n<hr style="border:0;border-top:1px solid #eee;margin:2em 0">\n'.join(sections))
    with io.open(out_path, 'w', encoding='utf-8') as f:
        f.write(out)

def escape(s):
    return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')

def main():
    os.makedirs(FILES_DIR, exist_ok=True)
    os.makedirs(HTML_DIR, exist_ok=True)
    names = [n for n in os.listdir(SRC) if os.path.isfile(os.path.join(SRC, n))]
    names = [n for n in names if n in META]
    names.sort(key=sort_key)
    # 预扫描：分配 id 与 EPUB 的 HTML 路径（AZW3 需指向同书 EPUB 的 HTML）
    id_map = {}
    epub_html_map = {}
    for i, name in enumerate(names, 1):
        bid = 'b%02d' % i
        id_map[name] = bid
        if os.path.splitext(name)[1].lower() == '.epub':
            epub_html_map[name] = 'html/%s.html' % bid
    books = []
    for name in names:
        src = os.path.join(SRC, name)
        title, author, lang, cat = META[name]
        ext = os.path.splitext(name)[1].lower()
        # 无扩展名的 .doc 已由 Word 预先转为 PDF
        if name == '福尔摩斯全集VI.归来记(英文版)':
            ext = '.pdf'
        bid = id_map[name]
        size_mb = round(os.path.getsize(src) / 1048576, 1)
        safe = re.sub(r'[\\/:*?"<>|]', '_', name)
        if ext == '.epub':
            # 转 HTML（路径预扫描已分配）
            out_name = bid + '.html'
            out_path = os.path.join(HTML_DIR, out_name)
            log('转换 EPUB -> HTML:', title)
            try:
                epub_to_html(src, out_path, title)
                read_path = epub_html_map[name]
            except Exception as e:
                log('  转换失败，回退复制原文件:', e)
                shutil.copy2(src, os.path.join(FILES_DIR, safe))
                read_path = 'files/' + safe
        elif ext == '.azw3':
            # AZW3 与 EPUB 为同书（邓小平文选），用 EPUB 转换出的 HTML 阅读
            epub_name = '06邓小平文选 (全3卷) (邓小平) ().epub'
            read_path = epub_html_map.get(epub_name)
            if not read_path:
                shutil.copy2(src, os.path.join(FILES_DIR, safe))
                read_path = 'files/' + safe
            log('AZW3 -> 指向同书 EPUB HTML:', read_path)
        elif ext == '.pdf':
            if name == '福尔摩斯全集VI.归来记(英文版)':
                # 已由 Word 转为 PDF，文件名带 .pdf
                read_path = 'files/福尔摩斯全集VI.归来记(英文版).pdf'
            else:
                dst = os.path.join(FILES_DIR, safe)
                if not (os.path.exists(dst) and os.path.getsize(dst) == os.path.getsize(src)):
                    shutil.copy2(src, dst)
                read_path = 'files/' + safe
        else:
            shutil.copy2(src, os.path.join(FILES_DIR, safe))
            read_path = 'files/' + safe

        books.append({
            'id': bid, 'title': title, 'author': author, 'lang': lang, 'cat': cat,
            'format': ('PDF' if ext == '.pdf' else 'EPUB' if ext == '.epub' else 'AZW3'),
            'file': read_path, 'raw': name, 'size': size_mb
        })

    js = 'window.BOOKS=' + json.dumps(books, ensure_ascii=False, indent=1) + ';\n'
    with io.open(os.path.join(DST, 'books.js'), 'w', encoding='utf-8') as f:
        f.write(js)
    log('生成 books.js，共 %d 本' % len(books))
    for b in books:
        log('  %s %s [%s] %s' % (b['id'], b['title'], b['format'], b['file']))

if __name__ == '__main__':
    main()
