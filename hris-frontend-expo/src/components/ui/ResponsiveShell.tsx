import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView, useWindowDimensions } from 'react-native';
import { Text, IconButton, Divider, Button } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../../api/axiosConfig';
import { Palette, softCardShadow } from '../../theme/theme';
import { ConfirmDialog } from './ConfirmDialog';
import { ProtectedModal } from './ProtectedModal';
import { MyHrisLogo } from './MyHrisLogo';

export type NavItem = {
  key: string;
  label: string;
  icon: any;
  badge?: number;
  mobileTab?: boolean;
};

type ResponsiveShellProps = {
  items: NavItem[];
  activeKey: string;
  onSelect: (key: string) => void;
  userName: string;
  userRole: string;
  userSubtitle?: string;
  onLogout: () => void;
  headerRightExtra?: React.ReactNode;
  children: React.ReactNode;
};

export const ResponsiveShell: React.FC<ResponsiveShellProps> = ({
  items,
  activeKey,
  onSelect,
  userName,
  userRole,
  userSubtitle,
  onLogout,
  headerRightExtra,
  children,
}) => {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;
  const [logoutConfirm, setLogoutConfirm] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await api.get('/notifications');
      if (res.data?.success) {
        setNotifs(res.data.data || []);
        setUnreadCount(Number(res.data.unreadCount || 0));
      }
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleOpenNotifs = () => {
    setNotifOpen(true);
    loadNotifications();
  };

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifs((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const handlePressNotif = async (n: any) => {
    if (n.is_read === 0) {
      api.patch(`/notifications/${n.id}/read`).catch(() => {});
      setNotifs((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: 1 } : x)));
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    if (n.target_tab && items.some((i) => i.key === n.target_tab)) {
      setNotifOpen(false);
      onSelect(n.target_tab);
    }
  };

  const activeItem = items.find((i) => i.key === activeKey) || items[0];
  const mobileBottomItems = items.filter((i) => i.mobileTab !== false).slice(0, 5);
  const overflowItems = items.filter((i) => !mobileBottomItems.some((m) => m.key === i.key));

  // Avoid duplicate labels like "Manager • Manager"
  const cleanRoleLine =
    userSubtitle && userSubtitle.trim().toLowerCase() !== userRole.trim().toLowerCase()
      ? `${userRole} • ${userSubtitle}`
      : userRole;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.root}>
        {/* DESKTOP PERMANENT SIDEBAR */}
        {isDesktop && (
          <View style={styles.sidebar}>
            <View style={styles.brandRow}>
              <View style={styles.logoWrap}>
                <MyHrisLogo size={36} variant="dark" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.brandTitle}>MyHRIS</Text>
                <Text style={styles.brandSub}>Workspace & Payroll</Text>
              </View>
            </View>

            <View style={styles.userPill}>
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarInitial}>{(userName || 'U').charAt(0).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.userName} numberOfLines={1}>{userName}</Text>
                <Text style={styles.userRole} numberOfLines={1}>{cleanRoleLine}</Text>
              </View>
            </View>

            <Divider style={{ backgroundColor: 'rgba(255,255,255,0.1)', marginVertical: 14 }} />

            <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
              {items.map((item) => {
                const active = item.key === activeKey;
                return (
                  <TouchableOpacity
                    key={item.key}
                    style={[styles.sideItem, active && styles.sideItemActive]}
                    onPress={() => onSelect(item.key)}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons
                      name={item.icon}
                      size={20}
                      color={active ? Palette.white : Palette.onDarkSubtle}
                    />
                    <Text style={[styles.sideLabel, active && styles.sideLabelActive]} numberOfLines={1}>
                      {item.label}
                    </Text>
                    {item.badge && item.badge > 0 ? (
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>{item.badge > 99 ? '99+' : item.badge}</Text>
                      </View>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <TouchableOpacity style={styles.logoutBtn} onPress={() => setLogoutConfirm(true)}>
              <MaterialCommunityIcons name="logout" size={18} color="#F3C1B9" />
              <Text style={styles.logoutText}>Keluar</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* MAIN AREA */}
        <View style={styles.main}>
          {/* TOP HEADER BAR */}
          <View style={styles.topBar}>
            <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
              <Text style={styles.pageTitle} numberOfLines={1}>{activeItem?.label || 'Dashboard'}</Text>
              {!isDesktop && (
                <Text style={styles.mobileSub} numberOfLines={1}>
                  {userName} • {userRole}
                </Text>
              )}
            </View>
            <View style={styles.topActions}>
              {headerRightExtra}
              <TouchableOpacity
                onPress={handleOpenNotifs}
                style={styles.bellBtn}
                accessibilityLabel="Notifikasi"
              >
                <MaterialCommunityIcons name="bell-outline" size={20} color={Palette.indigo} />
                {unreadCount > 0 ? (
                  <View style={styles.bellBadge}>
                    <Text style={styles.bellBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
                  </View>
                ) : null}
              </TouchableOpacity>
              {!isDesktop &&
                overflowItems.map((ov) => (
                  <TouchableOpacity
                    key={ov.key}
                    onPress={() => onSelect(ov.key)}
                    style={[styles.overflowIconBtn, activeKey === ov.key && styles.overflowIconBtnActive]}
                    accessibilityLabel={ov.label}
                  >
                    <MaterialCommunityIcons
                      name={ov.icon}
                      size={18}
                      color={activeKey === ov.key ? Palette.white : Palette.indigo}
                    />
                    {overflowItems.length === 1 && (
                      <Text style={[styles.overflowLabel, activeKey === ov.key && { color: Palette.white }]}>
                        {ov.label}
                      </Text>
                    )}
                  </TouchableOpacity>
                ))}
              {!isDesktop && (
                <IconButton
                  icon="logout"
                  size={20}
                  iconColor={Palette.textMuted}
                  onPress={() => setLogoutConfirm(true)}
                  style={{ margin: 0 }}
                />
              )}
            </View>
          </View>

          {/* SCREEN CONTENT */}
          <View style={styles.content}>{children}</View>

          {/* MOBILE BOTTOM NAVIGATION */}
          {!isDesktop && (
            <View style={styles.bottomBar}>
              {mobileBottomItems.map((item) => {
                const active = item.key === activeKey;
                return (
                  <TouchableOpacity
                    key={item.key}
                    style={styles.bottomItem}
                    onPress={() => onSelect(item.key)}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.bottomIconWrap, active && styles.bottomIconWrapActive]}>
                      <MaterialCommunityIcons
                        name={item.icon}
                        size={21}
                        color={active ? Palette.indigo : Palette.textMuted}
                      />
                      {item.badge && item.badge > 0 ? (
                        <View style={styles.bottomBadge}>
                          <Text style={styles.bottomBadgeText}>{item.badge > 9 ? '9+' : item.badge}</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={[styles.bottomLabel, active && styles.bottomLabelActive]} numberOfLines={1}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      </View>

      <ProtectedModal
        visible={notifOpen}
        title="Notifikasi"
        subtitle={`${unreadCount} belum dibaca`}
        maxWidth={460}
        maxHeight={420}
        onClose={() => setNotifOpen(false)}
        footer={
          <>
            {unreadCount > 0 && (
              <Button mode="text" onPress={handleMarkAllRead}>
                Tandai Semua Dibaca
              </Button>
            )}
            <Button mode="contained" buttonColor={Palette.indigo} style={{ borderRadius: 999 }} onPress={() => setNotifOpen(false)}>
              Tutup
            </Button>
          </>
        }
      >
        {notifs.length === 0 ? (
          <Text style={{ color: Palette.textMuted, textAlign: 'center', paddingVertical: 28, fontSize: 13 }}>
            Belum ada notifikasi baru.
          </Text>
        ) : (
          notifs.map((n, idx) => (
            <TouchableOpacity
              key={n.id}
              onPress={() => handlePressNotif(n)}
              style={[
                styles.notifItem,
                idx === 0 && { borderTopWidth: 0 },
                n.is_read === 0 && { backgroundColor: Palette.primaryLight },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.notifTitle}>{n.title}</Text>
                <Text style={styles.notifMsg}>{n.message}</Text>
                <Text style={styles.notifTime}>
                  {new Date(n.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                </Text>
              </View>
              {n.is_read === 0 && <View style={styles.notifDot} />}
            </TouchableOpacity>
          ))
        )}
      </ProtectedModal>

      <ConfirmDialog
        visible={logoutConfirm}
        title="Konfirmasi Keluar"
        message="Apakah Anda yakin ingin keluar dari akun HRIS ini?"
        confirmLabel="Keluar"
        destructive
        onConfirm={() => {
          setLogoutConfirm(false);
          onLogout();
        }}
        onCancel={() => setLogoutConfirm(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Palette.bg },
  root: { flex: 1, flexDirection: 'row', backgroundColor: Palette.bg },
  sidebar: {
    width: 254,
    backgroundColor: Palette.navy,
    paddingHorizontal: 16,
    paddingVertical: 22,
    margin: 12,
    marginRight: 0,
    borderRadius: 28,
    ...softCardShadow,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18, paddingHorizontal: 4 },
  logoWrap: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: Palette.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoMonogram: { fontSize: 22, fontWeight: '900', color: Palette.navy },
  brandTitle: { color: Palette.white, fontSize: 18, fontWeight: '900', letterSpacing: 0.2 },
  brandSub: { color: Palette.heroAccent, fontSize: 11, fontWeight: '600' },
  userPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Palette.navyLight,
    padding: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(243,199,148,0.16)',
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Palette.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitial: { color: Palette.white, fontWeight: '800', fontSize: 15 },
  userName: { color: Palette.white, fontWeight: '700', fontSize: 13 },
  userRole: { color: Palette.onDarkSubtle, fontSize: 11, marginTop: 1 },
  sideItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 999,
    marginBottom: 5,
  },
  sideItemActive: { backgroundColor: Palette.primary },
  sideLabel: { color: Palette.onDarkMuted, fontSize: 14, fontWeight: '600', flex: 1 },
  sideLabelActive: { color: Palette.white, fontWeight: '800' },
  badge: {
    backgroundColor: Palette.rose,
    borderRadius: 999,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeText: { color: Palette.white, fontSize: 10, fontWeight: '800' },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 13,
    borderRadius: 999,
    backgroundColor: 'rgba(181,69,60,0.2)',
    marginTop: 8,
  },
  logoutText: { color: '#F3C1B9', fontWeight: '700', fontSize: 13 },
  main: { flex: 1, backgroundColor: Palette.bg, minWidth: 0 },
  topBar: {
    height: 64,
    backgroundColor: Palette.surface,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    marginHorizontal: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Palette.border,
    ...softCardShadow,
  },
  pageTitle: { fontSize: 18, fontWeight: '900', color: Palette.text },
  mobileSub: { fontSize: 11, color: Palette.textMuted, marginTop: 1 },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bellBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: Palette.rose,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
  bellBadgeText: { color: Palette.white, fontSize: 9, fontWeight: '800' },
  notifItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    borderRadius: 12,
    marginBottom: 4,
  },
  notifTitle: { fontSize: 13, fontWeight: '800', color: Palette.text },
  notifMsg: { fontSize: 12, color: Palette.textMuted, marginTop: 2 },
  notifTime: { fontSize: 10.5, color: Palette.textSubtle, marginTop: 3 },
  notifDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Palette.primary },
  overflowIconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: Palette.primaryLight,
    borderWidth: 1,
    borderColor: '#DEC5AD',
  },
  overflowIconBtnActive: { backgroundColor: Palette.indigo, borderColor: Palette.indigo },
  overflowLabel: { fontSize: 11, fontWeight: '700', color: Palette.indigo },
  content: { flex: 1, minWidth: 0 },
  bottomBar: {
    flexDirection: 'row',
    backgroundColor: Palette.surface,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    paddingVertical: 8,
    paddingHorizontal: 6,
    marginHorizontal: 12,
    marginBottom: 10,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: Palette.border,
    ...softCardShadow,
  },
  bottomItem: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 2 },
  bottomIconWrap: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    position: 'relative',
  },
  bottomIconWrapActive: { backgroundColor: Palette.primaryLight },
  bottomLabel: { fontSize: 10, fontWeight: '600', color: Palette.textMuted, marginTop: 2 },
  bottomLabelActive: { color: Palette.indigo, fontWeight: '800' },
  bottomBadge: {
    position: 'absolute',
    top: -2,
    right: 4,
    backgroundColor: Palette.rose,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
  bottomBadgeText: { color: Palette.white, fontSize: 9, fontWeight: '800' },
});
