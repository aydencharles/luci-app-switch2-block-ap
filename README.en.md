<div align="center">

# Switch 2 LAN Guard

**Keep local PS5 streaming available while restricting Internet access for up to eight consoles on a bridged OpenWrt access point.**

[简体中文](README.md) · **English**

**Experimental** · [Install](#install) · [Setup](#setup) · [Verification](#verification) · [Credits](#credits) · [MIT](LICENSE)

</div>

![The OpenWrt bridge allows the selected PS5 and local connection checks while blocking Internet traffic from the Switch 2](docs/images/bridge.svg)

**Original project credit**　Thanks to [@xbcyl813](https://github.com/xbcyl813) for [luci-app-switch2-block](https://github.com/xbcyl813/luci-app-switch2-block/tree/v1.0.7). Its local connectivity check and LuCI menu inspired this project. This edition implements its own filtering, service management and interface for bridged access points.

When the main router provides the gateway and DHCP, Wi-Fi traffic can cross the AP at Layer 2. This plugin matches and counts traffic by source MAC as packets enter the bridge. It keeps the existing Ethernet ports and subnet intact and leaves the PS5, NAS and other devices’ Internet policies unchanged.

> [!WARNING]
> **Protection starts disabled.** Tests on the AX1800 covered LuCI, loading and removing rules, blocking selected LAN test packets, and local DNS and HTTP replies. End-to-end console streaming, Internet isolation and protection after reboot still need hardware verification. Disconnect the main router’s Internet uplink for initial setup. Keep the AP connected to the LAN.

## Requirements

| Component | Current requirements |
| --- | --- |
| Tested platform | Xiaomi AX1800 (RM1800), OpenWrt 25.12.7 |
| Main router | `192.168.31.1`, serving DHCP |
| Wired AP | `192.168.31.2/24`, with `phy0-ap0` on `br-lan` |
| PS5 | Reserve an IPv4 address from `192.168.31.3` to `192.168.31.254` on the main router |
| Runtime | LuCI, rpcd file API, procd, fw4, nftables bridge filtering and inet NAT, dnsmasq, uHTTPd with CGI |
| Free ports | TCP/UDP `10531` and TCP `18081` |

The subnet and some interface names are hard-coded. The installer checks the AP address and wireless interface. Other layouts require source changes. Remove any conflicting version of the original plugin before installation.

## Install

Back up the AP configuration. On a computer with Git and OpenSSH, clone the repository, review the scripts and copy the required files to the AP. The AP can stay offline.

```sh
git clone --depth 1 https://github.com/aydencharles/luci-app-switch2-block-ap.git
cd luci-app-switch2-block-ap
ssh root@192.168.31.2 'mkdir -p /tmp/switch2-block-src'
scp -O -r root install.sh uninstall.sh root@192.168.31.2:/tmp/switch2-block-src/
```

After the files have transferred successfully, run the installer from the same computer.

```sh
ssh root@192.168.31.2 'cd /tmp/switch2-block-src && sh install.sh root'
```

Refresh LuCI or sign in again. The script installs files directly and registers a startup service. No APK entry appears in the package manager. Keep the local source directory for removal.

### Upgrade an earlier version

Copy the new files as above and replace the last install command with the following command. This preserves the registered MAC, PS5 address, active rules and counters. Hard-refresh LuCI before editing the list.

```sh
ssh root@192.168.31.2 'cd /tmp/switch2-block-src && sh install.sh root --upgrade'
```

## Setup

Open **Network → Switch 2 联网保护** in LuCI. The interface is in Chinese. The screenshot shows two sample entries before saving, with optional LAN access selected.

![LuCI setup form with two wireless MACs sharing one PS5 LAN IP](docs/images/setup.png)

1. Keep the consoles offline. Enter the first Wi-Fi MAC under **主机无线 MAC** and click **＋ 添加主机** (Add console) for each additional device. Enter up to eight unique MAC addresses. Keep the management computer off the list.
2. Enter the reserved PS5 IPv4 address under **共用 PS5 内网 IP**. Click **保存并启用** (Save and enable). Check the rule status for each MAC. Removing or replacing an address and saving ends protection for that address. The devices share a PS5 destination and have independent counters.
3. With the Internet uplink disconnected and the LAN active, check all four indicators for bridge rules, dedicated DNS, the test page and startup.
4. Connect the Switch 2 to this AP. Leave IP assignment automatic and set both DNS fields manually to `192.168.31.2`. Enter the PS5 address manually in the streaming client. The rules block discovery broadcasts.

### Optional LAN access

By default, only the selected PS5 and essential services are allowed. To reach the consoles directly from a computer, phone or NAS, select **允许内网互访** (Allow LAN access) and click **保存并启用**. This applies to every registered MAC. Upgrading a policy without this setting leaves the option off.

- This allows IPv4 traffic in both directions with `192.168.31.3` through `192.168.31.254`, including connections initiated by a console. Enable this only on trusted networks. Avoid LAN proxies that can relay traffic to the Internet.
- The gateway at `.1` and AP at `.2` keep their existing restrictions. The rules still block direct Internet access, IPv6 and broadcast or multicast discovery.
- Enter the console’s current IPv4 address and service port in your client. Refresh the status and check **其他内网** (Other LAN) for replies. PS5 traffic still counts separately under **发往 PS5**.

## Verification

Run a basic connection test, then click **刷新状态** (Refresh status). The enabled view below uses sample addresses and simulated counters.

![Example LuCI status with bridge and service indicators, packet counts and connection counts](docs/images/status.png)

| What you see | What to check |
| --- | --- |
| **主机发包** (console packets) stays at zero | Check the registered MAC and the AP the console joined. Several APs can share the same Wi-Fi name. |
| **DNS 连接** or **检测网页连接** stays flat | Check the console’s DNS settings and start a fresh test. Cached results and reused connections can affect these counts. |
| **发往 PS5** (packets to PS5) stays at zero | Compare the current PS5 IPv4 address with the address in the streaming client. |
| **已拦截** (dropped packets) increases | Traffic is hitting the drop rule. Verify public IPv4 and IPv6 separately. |

The first four counters in each row count packets. The last two count new connections. Reloading the rules resets the counters. A successful basic connection test confirms a local response only. Speed and NAT tests may still fail.

**Check Internet isolation.** Disconnect all consoles. Keep their entries and add a separate row for a test device’s MAC on this Wi-Fi network. Disable cellular data and other connections. Restore the uplink and check that previously working direct public IPv4 connections, external DNS and public IPv6 connections (where available) fail. Confirm the drop count increases and the PS5 remains reachable. Disconnect the uplink again, remove the test device, save and check each console’s counters before deciding whether to reconnect the Internet.

<details>
<summary><strong>How does filtering work, and what can bypass it?</strong></summary>

- The [controller](root/usr/libexec/switch2-block/control) matches the source MAC at the nftables `bridge prerouting` hook. By default it allows ARP, DHCP to specific destinations, the AP’s check services and IPv4 to the selected PS5. It drops other packets from the matched device, including IPv6.
- [Dedicated services](root/usr/libexec/switch2-block/serve) answer the basic connection test. The plugin redirects the registered console’s DNS and HTTP requests to the AP’s dedicated ports.
- Protection covers matching traffic that traverses the software bridge. A wired dock, another AP, a different MAC, hardware bypass or a stopped firewall can defeat that assumption. Consider adding an Internet block at the main gateway. Verify protection again after rebooting or updating firmware.

</details>

## Uninstall

Disconnect all registered consoles from Wi-Fi and click **停用全部保护** (Disable protection for all devices) in LuCI. From the source directory on your computer, run the following command.

```sh
ssh root@192.168.31.2 sh < uninstall.sh
```

The policy file at `/etc/switch2-block/policy.nft` can retain device addresses. Keep it out of public issue reports.

## Credits

| Project and author | Contribution |
| --- | --- |
| [@xbcyl813](https://github.com/xbcyl813) · [luci-app-switch2-block v1.0.7](https://github.com/xbcyl813/luci-app-switch2-block/tree/v1.0.7) | Original project. Its dedicated DNS service, HTTP connectivity response and LuCI menu informed this implementation. |
| [@byizmysh](https://github.com/byizmysh) · [SWFence](https://github.com/byizmysh/SWFence) | Its [bridge rules](https://github.com/byizmysh/SWFence/blob/main/packages/swfence/files/usr/lib/swfence/templates/bridge.nft) informed the choice to filter by MAC at bridge ingress. |
| [OpenWrt](https://github.com/openwrt/openwrt) · [LuCI](https://github.com/openwrt/luci) | Router OS, service management and web administration framework. |

Original code in this repository is available under the [MIT License](LICENSE). Referenced projects retain their respective rights. This project is unaffiliated with Nintendo and Sony.
