# The release build is made smaller by R8 (Google Play asks for it from February 2027). The libraries bring their own rules.
# What the web page calls by name must keep its name: TKAds and TKApp.
-keepclassmembers class com.teachingkishan.current.** {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes JavascriptInterface
# Crash reports in Play Console stay readable (the mapping file goes up inside the .aab).
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
