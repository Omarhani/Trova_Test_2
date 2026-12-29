/** The Registration Requests page's texts (one place per text; only the language seen in the app) */
export const PendingRequestsTexts = {
  menuLink: ['طلبات التسجيل', 'Registration Requests'],
  title: ['طلبات التسجيل', 'Registration Requests'],
  addEmployee: ['إضافة موظف', 'اضافة موظف', 'Add Employee'],
  incompleteTab: ['غير مستكمل', 'Incomplete'],
  search: ['بحث', 'Search'],
  firstName: ['الاسم الأول', 'First name', 'First Name'],
  lastName: ['الاسم الثاني', 'Last name', 'Last Name'],
  userName: ['اسم المستخدم', 'User Name'],
  jobNumber: ['الرقم الوظيفي', 'Employee Id'],
  jobTitle: ['المسمى الوظيفي', 'Job Title'],
  department: ['الادارة', 'الإدارة', 'Department'],
  editEmployee: ['تعديل الموظف', 'Edit Employee'],
  deleteEmployee: ['حذف الطلب', 'Delete request', 'هل أنت متأكد من حذف الموظف ؟', 'Delete'],
  save: ['حفظ', 'Save'],
  cancel: ['الغاء', 'إلغاء', 'Cancel'],
  ok: ['موافق', 'حذف', 'OK', 'Delete'],
  nameColumn: ['الاسم', 'Name'],
  jobNumberColumn: ['الرقم الوظيفي', 'Employee Id'],
  departmentColumn: ['الإدارة', 'Department'],
} as const;

/** "Department: first department in the list" - the test data that means "pick the first real department" */
export const FIRST_DEPARTMENT = 'first department in the list';
