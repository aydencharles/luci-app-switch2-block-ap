<div align="center">

# Switch 2 联网保护

**在有线桥接的 OpenWrt AP 上，保留到 PS5 的局域网串流，限制指定主机访问互联网。**

**简体中文** · [English](README.en.md)

[v0.1.0 实验版](https://github.com/aydencharles/luci-app-switch2-block-ap/releases/tag/v0.1.0) · [安装](#安装) · [界面与配置](#界面与配置) · [验证](#验证) · [Credits](#credits) · [MIT](LICENSE)

</div>

![Switch 2 的流量经过 OpenWrt 网桥，允许访问指定 PS5 和本地检测服务，阻止公网访问](docs/images/bridge.svg)

**原项目致谢**　感谢 [@xbcyl813](https://github.com/xbcyl813) 的 [luci-app-switch2-block](https://github.com/xbcyl813/luci-app-switch2-block/tree/v1.0.7)。本项目参考了原作的本地联网检测方案和 LuCI 入口，针对有线 AP 的桥接流量重新实现了过滤规则、服务管理和界面。

当主路由负责网关与 DHCP 时，Wi-Fi 客户端的流量可以直接穿过 AP 的网桥。这个插件在网桥入口按源 MAC 匹配一台 Switch 2，保留原有有线端口和网段。PS5、NAS 及其他设备的联网策略保持不变。

> [!WARNING]
> **默认关闭。** 仅验证过 AX1800 上的 LuCI、规则加载与撤销、局域网测试包拦截、本地 DNS 和 HTTP 响应。Switch 2 与 PS5 真机串流、公网隔离及重启后保护仍待验证。首次测试先断开主路由的互联网线路，保留 AP 上联与局域网。

## 适用条件

| 项目 | v0.1.0 的要求 |
| --- | --- |
| 已测试平台 | 小米 AX1800（RM1800），OpenWrt 25.12.7 |
| 主路由 | `192.168.31.1`，负责 DHCP |
| 有线 AP | `192.168.31.2/24`，无线接口 `phy0-ap0` 接入 `br-lan` |
| PS5 | 在主路由保留一个固定 IPv4，范围为 `192.168.31.3` 至 `192.168.31.254` |
| 运行环境 | LuCI、rpcd 文件接口、procd、fw4、nftables 的 bridge 过滤与 inet NAT、dnsmasq、支持 CGI 的 uHTTPd |
| 空闲端口 | TCP/UDP `10531` 和 TCP `18081` |

网段和部分接口名写在代码中。安装脚本会检查 AP 地址和无线接口。其他网络布局需先适配源码。请勿与原版或其他同名插件混装。

## 安装

1. 备份 AP 配置。下载 [安装包](https://github.com/aydencharles/luci-app-switch2-block-ap/releases/download/v0.1.0/luci-app-switch2-block-ap-0.1.0.tar.gz) 和 [SHA-256 校验文件](https://github.com/aydencharles/luci-app-switch2-block-ap/releases/download/v0.1.0/luci-app-switch2-block-ap-0.1.0.sha256)，放入 AP 的同一目录。
2. 以 root 登录 AP，进入该目录。校验通过后才继续解压和安装。

```sh
sha256sum -c luci-app-switch2-block-ap-0.1.0.sha256 &&
tar -xzf luci-app-switch2-block-ap-0.1.0.tar.gz &&
cd luci-app-switch2-block-ap-0.1.0 &&
sh install.sh root
```

3. 刷新 LuCI，必要时重新登录。脚本直接安装文件并注册开机服务，软件包管理器中没有对应的 APK 记录。保留解压目录以便卸载。

## 界面与配置

打开 **网络 → Switch 2 联网保护**。下图展示未启用时的中文界面。

![LuCI 初始设置页，包含 NS2 无线 MAC 和 PS5 内网 IP 两个输入框](docs/images/setup.png)

1. 让 Switch 2 保持离线。在 **NS2 无线 MAC** 填写主机无线网卡地址，避免误填底座、路由器或管理电脑的 MAC。
2. 在 **PS5 内网 IP** 填写预留地址，点击 **保存并启用**。更换登记的 MAC 会移除对旧地址的保护。
3. 确认主路由已断开互联网、局域网仍连通。检查桥接规则、专用 DNS、检测网页和开机加载四项状态。
4. 让 Switch 2 连接该 AP，IP 选择自动获取，手动将主 DNS 和备用 DNS 都设为 `192.168.31.2`。串流客户端中手动填写 PS5 地址，自动发现广播未放行。

## 验证

执行一次基础联网检测后，点击 **刷新状态**。下图使用示例 MAC、IP 和模拟计数，展示启用后的界面。

![LuCI 启用状态示例，显示桥接规则、检测服务及五个计数器](docs/images/status.png)

| 观察结果 | 下一步 |
| --- | --- |
| 主机发包始终为零 | 检查登记的 MAC 和实际连接的 AP。相同 Wi-Fi 名称可能对应多个接入点。 |
| DNS 或检测网页连接没有增加 | 确认主机 DNS 指向 AP，再发起一次新检测。连接复用或缓存可能影响计数。 |
| 发往 PS5 没有增加 | 核对 PS5 当前 IPv4 和串流客户端填写的地址。 |
| 已拦截持续增加 | 有流量命中丢弃规则。仍需分别验证公网 IPv4 和 IPv6。 |

前三项按数据包计数，DNS 和网页按新连接计数。规则重载后清零。基础联网检测成功仅表明本地服务应答，测速或 NAT 类型检测仍可能失败。

**验证公网隔离。** 先让 Switch 2 离线，临时登记另一台测试设备在该 Wi-Fi 上的 MAC，关闭蜂窝数据和其他网络。恢复上联，确认原本可用的公网 IPv4 直连、外部 DNS 和公网 IPv6（上游支持时）均失败，拦截计数增加且 PS5 仍可达。再次断开互联网，换回 Switch 2 的 MAC 并核对命中情况，再决定是否恢复外网。

<details>
<summary><strong>规则如何工作？哪些路径不受保护？</strong></summary>

- [过滤脚本](root/usr/libexec/switch2-block/control) 在 nftables 的 `bridge prerouting` 按源 MAC 匹配。允许 ARP、指定目的的 DHCP、AP 的检测服务及发往 PS5 的 IPv4。其他匹配的发包一律丢弃，包括 IPv6。
- [独立服务](root/usr/libexec/switch2-block/serve) 处理本地检测请求。插件将登记主机发往 AP 的 DNS 和 HTTP 请求重定向到专用端口。
- 仅覆盖经过本机网桥且源 MAC 匹配的流量。换用底座、切换 AP、改变 MAC、流量绕过软件网桥或防火墙停止时，保护可能失效。建议在上级网关也限制主机外网权限。重启或升级固件后请重新验证。

</details>

## 卸载

先断开 Switch 2 的 Wi-Fi，在 LuCI 点击 **停用保护**，再进入原安装目录运行 `sh uninstall.sh`。策略文件 `/etc/switch2-block/policy.nft` 可能保留设备地址，提交问题时请勿上传原始配置。

## Credits

| 项目与作者 | 参考内容 |
| --- | --- |
| [@xbcyl813](https://github.com/xbcyl813) · [luci-app-switch2-block v1.0.7](https://github.com/xbcyl813/luci-app-switch2-block/tree/v1.0.7) | 原项目。参考了独立 DNS、HTTP 联网检测应答和 LuCI 菜单设计。 |
| [@byizmysh](https://github.com/byizmysh) · [SWFence](https://github.com/byizmysh/SWFence) | [桥接过滤规则](https://github.com/byizmysh/SWFence/blob/main/packages/swfence/files/usr/lib/swfence/templates/bridge.nft) 为按 MAC 在网桥入口过滤提供了参考。 |
| [OpenWrt](https://github.com/openwrt/openwrt) · [LuCI](https://github.com/openwrt/luci) | 路由系统、服务管理与 Web 管理界面框架。 |

本仓库的原创代码采用 [MIT 许可](LICENSE)。各参考项目的权利归各自作者所有。本项目与 Nintendo、Sony 无隶属关系。
