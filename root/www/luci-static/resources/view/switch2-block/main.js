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
        var mac = E('input', { 'class': 'cbi-input-text', type: 'text', maxlength: 17, id:'s2mac', autocomplete:'off', placeholder:'填写无线 MAC 地址' });
        var ip = E('input', { 'class': 'cbi-input-text', type: 'text', maxlength: 15, id:'s2ip', autocomplete:'off', placeholder:'192.168.31.x' });
        mac.value = initial.mac;
        ip.value = initial.ps5;
        var info = E('div', { 'aria-live': 'polite' });
        var save = E('button', { 'class':'btn cbi-button cbi-button-apply',type:'button' }, '保存并启用');
        var stop = E('button', { 'class':'btn cbi-button cbi-button-negative',type:'button' }, '停用保护');
        var refresh = E('button', { 'class':'btn cbi-button cbi-button-neutral', type:'button' }, '刷新状态');
        var current = initial;
        function field(label, input, help) {
            return E('div', { 'class':'cbi-value' }, [
                E('label', { 'class':'cbi-value-title', 'for':input.id }, label),
                E('div', { 'class':'cbi-value-field' }, [input, E('div', { 'class':'cbi-value-description' }, help)])
            ]);
        }
        function draw(s) {
            current = s;
            var on = s.mode === 'on', ready = on && s.rules && s.dns && s.http && s.boot;
            stop.disabled = !on;
            var title = !on ? '未启用 · 尚未限制外网' : ready ? '规则与检测服务已就绪' : '保护不完整 · 请保持主机离线';
            var detail = !on ? '填好下方两项并保存。未启用时，这个 Wi-Fi 可以访问互联网。' :
                '当前登记 ' + s.mac + '  →  ' + s.ps5 + '。' + (ready ? '服务就绪不代表实际流量已验证。' : '请检查下方状态并重新保存。');
            var items = [['桥接规则',s.rules],['专用 DNS',s.dns],['检测网页',s.http],['开机加载',s.boot]];
            info.replaceChildren(E('div', { 'class': 'alert-message ' + (ready ? 'notice' : 'warning') }, [
                E('strong', {}, title), E('div', {}, detail)
            ]), E('p', {}, items.map(function(a) { return a[0] + (a[1] ? ' ✓' : ' —'); }).join('　')),
            E('div',{ 'class':'table' }, [
                E('div',{ 'class':'tr table-titles' },['主机发包','发往 PS5','已拦截','DNS 连接','检测网页连接'].map(function(t){ return E('div',{'class':'th'},t); })),
                E('div',{ 'class':'tr' },[s.seen,s.allowed,s.blocked,s.queries,s.tests].map(function(n){ return E('div',{'class':'td'},String(n)); }))
            ]), E('p',{'class':'cbi-value-description'},'前三项按数据包计数，后两项按新连接计数。重载规则后清零。'));
        }
        function submit(args) {
            save.disabled = refresh.disabled = stop.disabled = true;
            run(args).then(function(s) {
                if (args[0] === 'apply') { mac.value = s.mac; ip.value = s.ps5; }
                draw(s);
            }).catch(function(err) {
                ui.addNotification(null, E('p',{},err.message),'error');
                return run(['status']).then(draw).catch(function(){ info.textContent='状态未知，请保持主机离线并刷新。'; });
            }).finally(function() { save.disabled = refresh.disabled = false; stop.disabled = current.mode !== 'on'; });
        }
        refresh.onclick = function(){ submit(['status']); };
        save.onclick = function(){
            var m = mac.value.trim().toLowerCase().replace(/-/g,':'), p = ip.value.trim();
            if (!/^[0-9a-f][02468ace](:[0-9a-f]{2}){5}$/.test(m) || m === '00:00:00:00:00:00')
                return ui.addNotification(null,E('p',{},'请填写 NS2 无线 MAC 地址，例如六组用冒号分隔的十六进制数。'),'error');
            if (!/^192\.168\.31\.([3-9]|[1-9][0-9]|1[0-9][0-9]|2[0-4][0-9]|25[0-4])$/.test(p))
                return ui.addNotification(null,E('p',{},'请输入 192.168.31.3 至 192.168.31.254 之间的 PS5 地址。'),'error');
            if (current.mode === 'on' && current.mac !== m && !window.confirm('旧 MAC 的保护将被移除。确认旧设备已断开 Wi-Fi？')) return;
            submit(['apply',m,p]);
        };
        stop.onclick = function(){
            if (window.confirm('停用后 NS2 可能直接访问互联网。请先断开 NS2 的 Wi-Fi，确认停用？')) submit(['disable']);
        };
        draw(initial);
        return E('div',{},[
            E('h2',{},'Switch 2 联网保护'),
            E('p',{},'AX1800 有线中继　·　本机 Wi-Fi　·　单台主机'),
            E('div',{'class':'cbi-section'},[info,refresh]),
            E('div',{'class':'cbi-section'},[
                E('h3',{},'局域网串流'),
                field('NS2 无线 MAC',mac,'在主机的互联网设置中查看。请勿填写底座、PS5 或当前管理设备的地址。'),
                field('PS5 内网 IP',ip,'建议在主路由固定该地址。只允许 NS2 访问此 IPv4 地址，PS5 自身的外网权限保持原样。'),
                E('div',{'class':'cbi-page-actions'},[stop,' ',save])
            ]),
            E('div',{'class':'cbi-section'},[
                E('h3',{},'首次连接'),
                E('ol',{},[
                    E('li',{},'首次测试先断开主路由的互联网线路，保留 AX1800 上联。核对上方登记地址、桥接规则和服务状态。'),
                    E('li',{},'NS2 选择 本机 Wi-Fi，IP 自动，DNS 手动。主 DNS 与备用 DNS 均填 192.168.31.2。'),
                    E('li',{},'执行联网检测并刷新本页。核对主机发包、DNS 和网页连接计数。仅模拟基础检测，测速或 NAT 类型检测可能失败。'),
                    E('li',{},'串流时手动输入 PS5 地址。自动发现广播未放行。用测试设备验证公网 IPv4 和 IPv6 被拦截后，再恢复外网。')
                ]),
                E('p',{},'只保护经过本机且匹配登记 MAC 的流量。更换网络、网卡或关闭防火墙后需要重新验证。')
            ])
        ]);
    },
    handleSaveApply:null, handleSave:null, handleReset:null
});
