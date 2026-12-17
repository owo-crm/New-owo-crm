package pl.agentwkapeluszu.crm;

import android.content.pm.PackageManager;
import com.google.androidbrowserhelper.trusted.LauncherActivity;
import com.google.androidbrowserhelper.trusted.TwaLauncher;

/** Открывает CRM через Chrome, если он есть: только Chrome показывает уведомления от имени приложения (с иконкой AWK). */
public class Launcher extends LauncherActivity {
  private static final String CHROME = "com.android.chrome";

  @Override
  protected TwaLauncher createTwaLauncher() {
    try {
      getPackageManager().getPackageInfo(CHROME, 0);
      return new TwaLauncher(this, CHROME);
    } catch (PackageManager.NameNotFoundException e) {
      return super.createTwaLauncher();
    }
  }
}
