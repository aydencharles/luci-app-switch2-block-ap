#!/bin/sh
# Run in the extracted directory with root/ below it, or with the staging directory as argument.
set -eu
cd "${1:-root}"
check=/usr/libexec/switch2-block/control
[ "$(uci -q get network.lan.ipaddr)" = '192.168.31.2/24' ] && [ -d /sys/class/net/br-lan/brif/phy0-ap0 ] || exit 1
for file in ./etc/init.d/switch2-block ./usr/libexec/switch2-block/control ./usr/libexec/switch2-block/serve ./usr/libexec/switch2-block/www/cgi-bin/ctest; do sh -n "$file"; done
for file in ./usr/share/luci/menu.d/luci-app-switch2-block.json ./usr/share/rpcd/acl.d/luci-app-switch2-block.json; do jsonfilter -i "$file" -e '@' >/dev/null; done
paths='./etc/init.d/switch2-block
./etc/switch2-block/policy.nft
./usr/libexec/switch2-block/control
./usr/libexec/switch2-block/serve
./usr/libexec/switch2-block/www/cgi-bin/ctest
./usr/share/luci/menu.d/luci-app-switch2-block.json
./usr/share/nftables.d/ruleset-post/92-switch2-block.nft
./usr/share/rpcd/acl.d/luci-app-switch2-block.json
./www/luci-static/resources/view/switch2-block/main.js'
[ "$(cat ./etc/switch2-block/policy.nft)" = '# off - -' ] || exit 1
for p in $paths; do [ -f "$p" ] && [ ! -L "$p" ] || exit 1; done
# The multi-device update only replaces the controller, its ACL and the LuCI view.
# Keep the existing policy and active nftables counters until the next explicit save.
if [ "${2:-}" = "--upgrade" ]; then
    files="$check /usr/share/rpcd/acl.d/luci-app-switch2-block.json /www/luci-static/resources/view/switch2-block/main.js"
    policy=/etc/switch2-block/policy.nft
    [ -s "$policy" ] && [ -x "$check" ] || exit 1
    for f in /etc/init.d/switch2-block /usr/libexec/switch2-block/serve /usr/libexec/switch2-block/www/cgi-bin/ctest /usr/share/nftables.d/ruleset-post/92-switch2-block.nft; do
        cmp ".$f" "$f" || { echo "Incompatible installation: $f" >&2; exit 1; }
    done
    ".$check" status >/dev/null
    fw4 check
    backup=$(mktemp -d /tmp/switch2-rollback.XXXXXX)
    for f in $files; do
        [ -f "$f" ] && [ ! -L "$f" ] || exit 1
        cp -p "$f" "$backup/"
    done
    rollback() {
        for f in $files; do
            cp -p "$backup/${f##*/}" "$f"
            rm -f "$f.new.$$"
        done
        /etc/init.d/rpcd reload
    }
    trap rollback EXIT
    for f in $files; do
        cp -p ".$f" "$f.new.$$"
        mv -f "$f.new.$$" "$f"
    done
    "$check" status >/dev/null
    rm -f /tmp/luci-indexcache.*.json
    /etc/init.d/rpcd reload
    trap - EXIT
    echo "Updated. Backup: $backup"
    exit 0
fi
for p in $paths; do dst=$(echo "$p" | cut -c2-); if [ -e "$dst" ] || [ -L "$dst" ]; then echo "Exists: $dst"; exit 1; fi; done
[ ! -e /etc/config/switch2-block ] || exit 1
[ "$(nft list tables | grep -c ' s2_ap$' || :)" = 0 ] || exit 1
for p in $paths; do dst=$(echo "$p" | cut -c2-); mkdir -p "$(dirname "$dst")"; cp -p "$p" "$dst"; done
chmod 600 /etc/switch2-block/policy.nft
/etc/init.d/switch2-block enable
"$check" status
fw4 check
rm -f /tmp/luci-indexcache.*.json
/etc/init.d/rpcd reload
echo Installed
