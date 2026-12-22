import { NavigatorScreenParams } from '@react-navigation/native';

// Tipe parameter untuk Admin Navigator (Bottom Tab / Sidebar)
export type AdminNavigatorParamList = {
  dashboard: undefined;
  inputData: undefined;
  approval: undefined;
  laporan: undefined;
  payroll: undefined;
};

// Tipe parameter untuk Admin Stack (Root Stack untuk Admin)
export type AdminStackParamList = {
  AdminRoot: NavigatorScreenParams<AdminNavigatorParamList>; // Layar menu utama
  AddUser: undefined; // Layar form tambah (opsional, krn udah modal)
  UserDetail: { userId: number }; // Layar Detail User
  EditUser: { userId: number }; // Layar form edit (nanti)
};
