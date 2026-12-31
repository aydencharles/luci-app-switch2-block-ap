'use strict';
'require view';
'require fs';
'require ui';

function run(args) {
    return fs.exec('/usr/libexec/switch2-block/control', args).then(function(r) {
        if (r.code !== 0) throw new Error((r.stderr || r.stdout || '操作失败，请刷新后重试。').trim());
        return JSON.parse(r.stdout);
    });
}
return view.extend({
    load: function() { return run(['status']); },
    render: function(initial) {
        var list = E('div', { id:'s2-devices' });
        var ip = E('input', { 'class':'cbi-input-text', type:'text', maxlength:15, id:'s2ip', autocomplete:'off', placeholder:'192.168.31.x' });
        var lan = E('input', { type:'checkbox', id:'s2lan' });
        var info = E('div', { 'aria-live':'polite' });
        var current = initial, busy = false, rows = [];
        function button(label, style) {
            return E('button', { 'class':'btn cbi-button cbi-button-' + style, type:'button' }, label);
        }
        var save = button('保存并启用', 'apply');
        var stop = button('停用全部保护', 'negative');
        var refresh = button('刷新状态', 'neutral');
        var add = button('＋ 添加主机', 'add');
        function controls() {
            save.disabled = refresh.disabled = ip.disabled = lan.disabled = busy;
            add.disabled = busy || rows.length >= 8;
            stop.disabled = busy || current.mode !== 'on';
            rows.forEach(function(row, i) {
                row.input.disabled = busy;
                row.input.id = i ? 's2mac' + (i + 1) : 's2mac';
                row.input.setAttribute('aria-label', '主机 ' + (i + 1) + ' 无线 MAC');
                row.remove.disabled = busy || rows.length === 1;
            });
        }
        function appendRow(mac) {
            var input = E('input', { 'class':'cbi-input-text', type:'text', maxlength:17, autocomplete:'off', placeholder:'填写无线 MAC 地址' });
            input.value = mac;
            var remove = button('移除', 'remove');
            var row = { input:input, remove:remove };
            var item = E('div', { style:'display:flex;align-items:center;gap:.6rem;margin-bottom:.5rem;flex-wrap:wrap' }, [input, remove]);
            rows.push(row);
            list.appendChild(item);
            remove.onclick = function() {
                if (busy || rows.length <= 1) return;
                rows.splice(rows.indexOf(row), 1);
                item.remove();
                controls();
            };
            controls();
            return input;
        }
        add.onclick = function() {
            if (rows.length < 8 && !busy) appendRow('').focus();
        };
        function populate(s) {
            list.replaceChildren();
            rows = [];
            if (s.devices.length) s.devices.forEach(function(d) { appendRow(d.mac); });
            else appendRow('');
            ip.value = s.ps5;
            lan.checked = s.lan === 1;
        }
        function warn(message) { ui.addNotification(null, E('p', {}, message), 'error'); }
        function field(label, input, help) {
            return E('div', { 'class':'cbi-value' }, [
                E('label', { 'class':'cbi-value-title', 'for':input.id }, label),
                E('div', { 'class':'cbi-value-field' }, [input, E('div', { 'class':'cbi-value-description' }, help)])
            ]);
        }
        function tableRow(values, header) {
            return E('div', { 'class':header ? 'tr table-titles' : 'tr' }, values.map(function(v) {
                return E('div', { 'class':header ? 'th' : 'td', style:'white-space:nowrap' }, String(v));
            }));
        }
        function draw(s) {
            current = s;
            var on = s.mode === 'on', ready = on && s.rules && s.dns && s.http && s.boot;
            var title = !on ? '未启用 · 尚未限制外网' : ready ? '规则与检测服务已就绪' : '保护不完整 · 请保持主机离线';
            var detail = !on ? '填写无线 MAC 和 PS5 地址后保存。未启用时，这个 Wi-Fi 可以访问互联网。' :
                '已登记 ' + s.devices.length + ' 台主机，共用 PS5 ' + s.ps5 + '。' + (s.lan ? '允许内网互访。' : '仅放行 PS5 和必要服务。') + (ready ? '请逐台核对下方计数。' : '请检查下方状态并重新保存。');
            var items = [['桥接规则',s.rules],['专用 DNS',s.dns],['检测网页',s.http],['开机加载',s.boot]];
            var stats = [tableRow(['无线 MAC','规则','主机发包','发往 PS5','其他内网','已拦截','DNS 连接','检测网页连接'],true)];
            s.devices.forEach(function(d) {
                stats.push(tableRow([d.mac, d.rules ? '已加载' : on ? '缺失' : '已停用', d.seen, d.allowed, d.localPackets || 0, d.blocked, d.queries, d.tests]));
            });
            if (!s.devices.length) stats.push(tableRow(['尚未登记','—','—','—','—','—','—','—']));
            info.replaceChildren(E('div', { 'class':'alert-message ' + (ready ? 'notice' : 'warning') }, [
                E('strong', {}, title), E('div', {}, detail)
            ]), E('p', {}, items.map(function(a) { return a[0] + (a[1] ? ' ✓' : ' —'); }).join('　')),
            E('div', {style:'overflow-x:auto'}, [E('div', { 'class':'table', style:'min-width:790px' }, stats)]),
            E('p', {'class':'cbi-value-description'},'其他内网统计发往普通内网设备的数据包，不含 PS5。DNS 和网页按新连接统计。重载后清零。'));
            controls();
        }
        function submit(args) {
            if (busy) return;
            busy = true;
            controls();
            run(args).then(function(s) {
                if (args[0] === 'status' && s.revision !== current.revision) {
                    warn('其他页面已经更新配置。请重新加载页面，再继续编辑。');
                    info.textContent = '配置已变化，当前表单已过期。';
                    return;
                }
                draw(s);
                if (args[0] !== 'status') populate(s);
            }).catch(function(err) {
                warn(err.message);
                info.textContent = '请重新加载页面，核对当前生效的名单。';
            }).finally(function() { busy = false; controls(); });
        }
        refresh.onclick = function() { submit(['status']); };
        save.onclick = function() {
            var macs = rows.map(function(row) { return row.input.value.trim().toLowerCase().replace(/-/g,':'); });
            var p = ip.value.trim();
            for (var i = 0; i < macs.length; i++) {
                var m = macs[i];
                if (!/^[0-9a-f][02468ace](:[0-9a-f]{2}){5}$/.test(m) || m === '00:00:00:00:00:00')
                    return warn('第 ' + (i + 1) + ' 行需要有效的无线 MAC 地址。');
                if (macs.indexOf(m) !== i) return warn('第 ' + (i + 1) + ' 行的 MAC 地址重复。');
            }
            if (!/^192\.168\.31\.([3-9]|[1-9][0-9]|1[0-9][0-9]|2[0-4][0-9]|25[0-4])$/.test(p))
                return warn('请输入 192.168.31.3 至 192.168.31.254 之间的 PS5 地址。');
            var lost = current.devices.map(function(d) { return d.mac; }).filter(function(m) { return macs.indexOf(m) < 0; });
            if (current.mode === 'on' && lost.length && !window.confirm('这些设备将失去保护，请确认已断开 Wi-Fi。\n' + lost.join('\n'))) return;
            submit(['apply',macs.join(','),p,current.revision,lan.checked ? '1' : '0']);
        };
        stop.onclick = function(){
            if (window.confirm('将停用全部主机的保护。请先断开它们的 Wi-Fi，确认停用？')) submit(['disable',current.revision]);
        };
        populate(initial);
        draw(initial);
        return E('div',{},[
            E('h2',{},'Switch 2 联网保护'),
            E('p',{},'AX1800 有线中继　·　本机 Wi-Fi　·　最多 8 个无线 MAC'),
            E('div',{'class':'cbi-section'},[info,refresh]),
            E('div',{'class':'cbi-section'},[
                E('h3',{},'局域网串流'),
                field('主机无线 MAC',E('div',{id:'mac-group'},[list,add]),'每行一台，填写主机当前使用的无线 MAC。增删或替换地址后请保存。'),
                field('共用 PS5 内网 IP',ip,'建议在主路由固定该地址。所有登记主机都可以访问该地址。PS5 自身的外网权限保持原样。'),
                field('允许内网互访',lan,'对全部登记主机生效。勾选后可与 192.168.31.3 至 .254 双向直连。主路由和 AP 仍限必要服务，公网、IPv6 和自动发现仍受限。'),
                E('div',{'class':'cbi-page-actions'},[stop,' ',save])
            ]),
            E('div',{'class':'cbi-section'},[
                E('h3',{},'首次连接'),
                E('ol',{},[
                    E('li',{},'首次测试先断开主路由的互联网线路，保留 AX1800 上联。核对上方登记地址、桥接规则和服务状态。'),
                    E('li',{},'每台主机连接本机 Wi-Fi，IP 自动，DNS 手动。主 DNS 与备用 DNS 均填 192.168.31.2。'),
                    E('li',{},'执行联网检测并刷新本页。核对主机发包、DNS 和网页连接计数。仅模拟基础检测，测速或 NAT 类型检测可能失败。'),
                    E('li',{},'串流时手动输入 PS5 地址。自动发现广播未放行。用测试设备验证公网 IPv4 和 IPv6 被拦截后，再恢复外网。')
                ]),
                E('p',{},'只保护经过本机且匹配登记 MAC 的流量。更换网络、网卡或关闭防火墙后需要重新验证。')
            ])
        ]);
    },
    handleSaveApply:null, handleSave:null, handleReset:null
});
