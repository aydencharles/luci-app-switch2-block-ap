<div align="center">

# Switch 2 LAN Guard

**Keep local PS5 streaming available while restricting Internet access for one Switch 2 on a bridged OpenWrt access point.**

[简体中文](README.md) · **English**

[v0.1.0 pre-release](https://github.com/aydencharles/luci-app-switch2-block-ap/releases/tag/v0.1.0) · [Install](#install) · [Setup](#setup) · [Verification](#verification) · [Credits](#credits) · [MIT](LICENSE)

</div>

![The OpenWrt bridge allows the selected PS5 and local connection checks while blocking Internet traffic from the Switch 2](docs/images/bridge.svg)

**Original project credit**　Thanks to [@xbcyl813](https://github.com/xbcyl813) for [luci-app-switch2-block](https://github.com/xbcyl813/luci-app-switch2-block/tree/v1.0.7). Its local connectivity check and LuCI menu inspired this project. This edition implements its own filtering, service management and interface for bridged access points.

When the main router provides the gateway and DHCP, Wi-Fi traffic can cross the AP at Layer 2. This plugin matches a single source MAC as packets enter the bridge. It keeps the existing Ethernet ports and subnet intact and leaves the PS5, NAS and other devices’ Internet policies unchanged.

> [!WARNING]
> **Protection starts disabled.** Tests on the AX1800 covered LuCI, loading and removing rules, blocking selected LAN test packets, and local DNS and HTTP replies. End-to-end console streaming, Internet isolation and protection after reboot still need hardware verification. Disconnect the main router’s Internet uplink for initial setup. Keep the AP connected to the LAN.

## Requirements

| Component | v0.1.0 requirements |
| --- | --- |
| Tested platform | Xiaomi AX1800 (RM1800), OpenWrt 25.12.7 |
| Main router | `192.168.31.1`, serving DHCP |
| Wired AP | `192.168.31.2/24`, with `phy0-ap0` on `br-lan` |
| PS5 | Reserve an IPv4 address from `192.168.31.3` to `192.168.31.254` on the main router |
| Runtime | LuCI, rpcd file API, procd, fw4, nftables bridge filtering and inet NAT, dnsmasq, uHTTPd with CGI |
| Free ports | TCP/UDP `10531` and TCP `18081` |

The subnet and some interface names are hard-coded. The installer checks the AP address and wireless interface. Other layouts require source changes. Remove any conflicting version of the original plugin before installation.

## Install

1. Back up the AP configuration. Copy the [archive](https://github.com/aydencharles/luci-app-switch2-block-ap/releases/download/v0.1.0/luci-app-switch2-block-ap-0.1.0.tar.gz) and [SHA-256 checksum](https://github.com/aydencharles/luci-app-switch2-block-ap/releases/download/v0.1.0/luci-app-switch2-block-ap-0.1.0.sha256) into the same directory on the AP.
2. Log in to the AP as root. From that directory, verify the archive, extract it and run the installer.

```sh
sha256sum -c luci-app-switch2-block-ap-0.1.0.sha256 &&
tar -xzf luci-app-switch2-block-ap-0.1.0.tar.gz &&
cd luci-app-switch2-block-ap-0.1.0 &&
sh install.sh root
```

3. Refresh LuCI or sign in again. The script installs files directly and registers a startup service. No APK entry appears in the package manager. Keep the extracted directory for removal.

## Setup

Open **Network → Switch 2 联网保护** in LuCI. The interface is in Chinese. The screenshot shows the initial state with protection disabled.

![LuCI setup form with fields for the Switch 2 wireless MAC and PS5 LAN IP](docs/images/setup.png)

1. Keep the console offline. In **NS2 无线 MAC**, enter the console’s Wi-Fi MAC. Check that it belongs to the wireless adapter. The dock, router and management computer have different addresses.
2. In **PS5 内网 IP**, enter the reserved PS5 IPv4 address. Click **保存并启用** (Save and enable). Replacing the registered MAC removes protection from the previous device.
3. With the Internet uplink disconnected and the LAN active, check all four indicators for bridge rules, dedicated DNS, the test page and startup.
4. Connect the Switch 2 to this AP. Leave IP assignment automatic and set both DNS fields manually to `192.168.31.2`. Enter the PS5 address manually in the streaming client. The rules block discovery broadcasts.

## Verification

Run a basic connection test, then click **刷新状态** (Refresh status). The enabled view below uses sample addresses and simulated counters.

![Example LuCI status with bridge and service indicators, packet counts and connection counts](docs/images/status.png)

| What you see | What to check |
| --- | --- |
| **主机发包** (console packets) stays at zero | Check the registered MAC and the AP the console joined. Several APs can share the same Wi-Fi name. |
| **DNS 连接** or **检测网页连接** stays flat | Check the console’s DNS settings and start a fresh test. Cached results and reused connections can affect these counts. |
| **发往 PS5** (packets to PS5) stays at zero | Compare the current PS5 IPv4 address with the address in the streaming client. |
| **已拦截** (dropped packets) increases | Traffic is hitting the drop rule. Verify public IPv4 and IPv6 separately. |

The first three columns count packets. The last two count new connections. Reloading the rules resets the counters. A successful basic connection test confirms a local response only. Speed and NAT tests may still fail.

**Check Internet isolation.** Disconnect the Switch 2. Temporarily register a test device’s MAC for this Wi-Fi network. Disable cellular data and other connections. Restore the uplink and check that previously working direct public IPv4 connections, external DNS and public IPv6 connections (where available) fail. Confirm the drop count increases and the PS5 remains reachable. Disconnect the uplink again, restore the console’s MAC and check that packets match before deciding whether to reconnect the Internet.

<details>
<summary><strong>How does filtering work, and what can bypass it?</strong></summary>

- The [controller](root/usr/libexec/switch2-block/control) matches the source MAC at the nftables `bridge prerouting` hook. It allows ARP, DHCP to specific destinations, the AP’s check services and IPv4 to the selected PS5. It drops other packets from the matched device, including IPv6.
- [Dedicated services](root/usr/libexec/switch2-block/serve) answer the basic connection test. The plugin redirects the registered console’s DNS and HTTP requests to the AP’s dedicated ports.
- Protection covers matching traffic that traverses the software bridge. A wired dock, another AP, a different MAC, hardware bypass or a stopped firewall can defeat that assumption. Consider adding an Internet block at the main gateway. Verify protection again after rebooting or updating firmware.

</details>

## Uninstall

Disconnect the Switch 2 from Wi-Fi and click **停用保护** (Disable protection) in LuCI. Run `sh uninstall.sh` from the extracted directory. The policy file at `/etc/switch2-block/policy.nft` can retain device addresses. Keep it out of public issue reports.

## Credits

| Project and author | Contribution |
| --- | --- |
| [@xbcyl813](https://github.com/xbcyl813) · [luci-app-switch2-block v1.0.7](https://github.com/xbcyl813/luci-app-switch2-block/tree/v1.0.7) | Original project. Its dedicated DNS service, HTTP connectivity response and LuCI menu informed this implementation. |
| [@byizmysh](https://github.com/byizmysh) · [SWFence](https://github.com/byizmysh/SWFence) | Its [bridge rules](https://github.com/byizmysh/SWFence/blob/main/packages/swfence/files/usr/lib/swfence/templates/bridge.nft) informed the choice to filter by MAC at bridge ingress. |
| [OpenWrt](https://github.com/openwrt/openwrt) · [LuCI](https://github.com/openwrt/luci) | Router OS, service management and web administration framework. |

Original code in this repository is available under the [MIT License](LICENSE). Referenced projects retain their respective rights. This project is unaffiliated with Nintendo and Sony.
