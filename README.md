# Switch 2 联网保护 · OpenWrt 有线 AP 版

在桥接模式的 OpenWrt AP 上，按一台 Switch 2 的无线 MAC 限制外网访问，保留到指定 PS5 的 IPv4 串流。LuCI 中文页面可填写地址、启停保护、查看命中计数。主路由继续分配 IP，不需要拆分现有网桥。

**实验版，默认关闭。** 已在小米 AX1800（RM1800、OpenWrt 25.12.7）上验证 LuCI、规则加载与撤销、局域网测试包拦截、专用 DNS 和 HTTP 响应。尚未用 Switch 2 和 PS5 完成无线端到端串流、公网隔离或重启后的实测。请先断开互联网线路验证。

## 适用条件

| 项目 | 当前实现 |
| --- | --- |
| 主路由 | `192.168.31.1`，提供 DHCP |
| AP | 管理地址 `192.168.31.2/24`，无线接口 `phy0-ap0` 接入 `br-lan` |
| PS5 | 建议固定在 `192.168.31.3` 至 `192.168.31.254` |
| 系统 | LuCI、rpcd 文件接口、procd、fw4、nftables 的 bridge 过滤及 inet NAT、dnsmasq、uHTTPd CGI |
| 专用端口 | UDP/TCP 10531、TCP 18081，需空闲 |

网段和部分接口名写在代码中。其他拓扑需先移植，安装脚本会检查管理地址和无线接口。不要与同名插件混装。

## 安装

从 [Releases](https://github.com/aydencharles/luci-app-switch2-block-ap/releases) 下载压缩包，校验 SHA-256 后复制到 AP，解压并进入含有 `install.sh` 的目录。先备份配置，在 AP 上以 root 运行以下命令。

```sh
sh install.sh root
```

脚本直接安装文件，注册开机服务并刷新 LuCI。软件包管理器不会显示 APK 记录。刷新浏览器，必要时重新登录。

1. 保持主机离线，打开 **网络 → Switch 2 联网保护**。输入 NS2 的无线 MAC 和 PS5 的固定 IPv4，点击 **保存并启用**。保护仅覆盖当前登记的一个 MAC。
2. 首次连接前先断开主路由的互联网线路，保留 AP 上联和局域网。确认页面显示规则和服务就绪。
3. 让 NS2 连接该 AP，IP 自动获取，DNS 手动指定为 `192.168.31.2`。主、备 DNS 均使用该地址。
4. 刷新插件状态，观察主机发包、DNS 和检测网页计数。串流时手动指定 PS5 地址，自动发现广播未放行。

## 保护范围与验证

- 在 nftables 的 bridge prerouting 中匹配源 MAC。放行 ARP、指定目的的 DHCP、AP 的检测服务和发往 PS5 的 IPv4，丢弃其他匹配的发包，包括 IPv6。PS5 自身的外网权限不变。
- 专用 dnsmasq 和 uHTTPd 只模拟基础联网检测。测速、NAT 类型检测可能失败。网页成功也不能证明公网已被阻断。
- 只保护实际经过这台 AP 的流量。切换到另一台 AP、底座网卡、MAC 变化、流量绕过软件网桥或防火墙失效都可能导致保护失效。建议同时在主路由限制主机外网访问。
- 验证公网隔离时，让 NS2 保持离线。临时登记测试设备的无线 MAC，使用同一个 AP，关闭蜂窝数据和其他网络。恢复上联，核对原本可用的公网 IPv4 直连、外部 DNS 和已具备的公网 IPv6 均被阻断，拦截数增加且 PS5 仍可达。测试后再次断开互联网，恢复登记 NS2 的 MAC 并核对命中，再决定是否恢复互联网。规则重载会清空计数。

## 卸载

先将主机离线，在 LuCI 中停用保护，然后在本项目目录执行 `sh uninstall.sh`。插件策略文件位于 `/etc/switch2-block/policy.nft`，启用后包含设备地址，请勿将实机配置提交到仓库。

## 参考与许可

联网检测机制和 LuCI 菜单设计参考 [xbcyl813/luci-app-switch2-block](https://github.com/xbcyl813/luci-app-switch2-block/tree/v1.0.7)。本仓库为独立实现的桥接版本，原创代码采用 [MIT 许可](LICENSE)。本项目与 Nintendo、Sony 无隶属关系。
