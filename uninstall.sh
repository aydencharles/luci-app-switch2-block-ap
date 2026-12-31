#!/bin/sh
set -eu
[ -f /usr/libexec/switch2-block/control ] && [ -f /etc/switch2-block/policy.nft ] || exit 1
if grep -q '^# on ' /etc/switch2-block/policy.nft; then
    echo '请先断开 NS2，并在 LuCI 停用保护，再卸载。' >&2
    exit 1
fi
/etc/init.d/switch2-block disable
/etc/init.d/switch2-block stop
rm -f /etc/init.d/switch2-block /etc/switch2-block/policy.nft \
    /usr/libexec/switch2-block/control /usr/libexec/switch2-block/serve \
    /usr/libexec/switch2-block/www/cgi-bin/ctest \
    /usr/share/luci/menu.d/luci-app-switch2-block.json \
    /usr/share/rpcd/acl.d/luci-app-switch2-block.json \
    /usr/share/nftables.d/ruleset-post/92-switch2-block.nft \
    /www/luci-static/resources/view/switch2-block/main.js
rmdir /usr/libexec/switch2-block/www/cgi-bin /usr/libexec/switch2-block/www /usr/libexec/switch2-block /www/luci-static/resources/view/switch2-block /etc/switch2-block 2>/dev/null || :
rm -f /tmp/luci-indexcache.*.json
/etc/init.d/rpcd reload
