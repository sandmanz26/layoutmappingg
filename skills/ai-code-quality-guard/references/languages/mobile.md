# Mobile: Swift/iOS, Android, Flutter/Dart, React Native/Expo

Common to all: network/disk on the main thread, unbounded lists, full-resolution image decode, deprecated APIs for the real deployment target, platform config (Info.plist, AndroidManifest, permissions) forgotten. Build for the **minimum** target in CI.

## Swift / iOS (SwiftLint 0.65.1)
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| Swift 6 concurrency violations, UI off the main actor | `@MainActor`, `Sendable`, actors | Swift 6 language mode / `-strict-concurrency=complete` (flag not re-fetched: UNVERIFIED) |
| `!`, `try!`, `as!`, IUO properties | `guard let`, `do/catch`, `as?` | `force_unwrapping` (**opt in**), `force_try`, `force_cast`, `implicitly_unwrapped_optional` |
| `NavigationView`, `ObservableObject` on iOS 17+ targets | `NavigationStack`, `@Observable` when the target allows | build with warnings as errors at the real target |
| New APIs below the minimum target | `if #available` | build for the minimum target |
| `count == 0`, `filter{}.first`, `sorted().first` | `isEmpty`, `first(where:)`, `min()` | `empty_count`, `first_where`, `sorted_first_last`, `contains_over_first_not_nil` |
| `var x: Int? = nil` | `var x: Int?` | `implicit_optional_initialization` (**replaces `redundant_optional_initialization`**) |
| Strong delegates, `unowned` captures; unhandled throwing `Task` | `weak`, `[weak self]`; handle errors | `weak_delegate`, `unowned_variable_capture`, `unhandled_throwing_task`, `async_without_await` |
| Keys in the bundle, ATS disabled | server-side secrets, ATS on | gitleaks; plist grep in CI |

## Android (Kotlin, Compose, Gradle)
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| `AsyncTask`, `startActivityForResult`, `onBackPressed`, `kapt` | coroutines, Activity Result API, `OnBackPressedDispatcher`, KSP | `./gradlew lint` (warnings as errors / baseline) |
| Groovy snippets in `.kts`; hard-coded versions | version catalog `libs.versions.toml` | `./gradlew build --warning-mode=fail` |
| Main-thread I/O, `GlobalScope`, lifecycle leaks | `viewModelScope`, `collectAsStateWithLifecycle` | StrictMode in debug; detekt; LeakCanary |
| Missing `android:exported`, runtime permissions | declare explicitly | Android Lint security checks |
| Unremembered Compose state, unstable params | `remember`, stable params | `slackhq/compose-lints` (third-party; Google's Compose lint UNVERIFIED) |

## Flutter / Dart (dart.dev linter rules)
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| Removed widgets (`FlatButton`, `RaisedButton`, `WillPopScope`), `withOpacity` | `TextButton`/`ElevatedButton`, `PopScope`, `withValues` | `dart analyze --fatal-infos`; `dart fix --apply` |
| `BuildContext` across async gaps; `setState` after dispose | check `mounted` | `use_build_context_synchronously` |
| Un-awaited futures; subscriptions/sinks not closed | `await`/`unawaited()`; cancel/close | `unawaited_futures`, `discarded_futures`, `cancel_subscriptions`, `close_sinks` |
| `Container` for spacing/colour; missing `const`/keys | `SizedBox`/`ColoredBox`/`DecoratedBox`; `const` | `sized_box_for_whitespace`, `avoid_unnecessary_containers`, `prefer_const_constructors`, `use_key_in_widget_constructors` |
| `print`, `dynamic` calls, `catch` without `on` | logger, types, `on Exception catch` | `avoid_print`, `avoid_dynamic_calls`, `avoid_catches_without_on_clauses` |
| Code added but Info.plist / AndroidManifest not updated | update both platforms | CI `flutter build apk` + `ios --no-codesign` |
(`strict-raw-types` is an analyzer language option, not a lint.)

## React Native / Expo
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| Web APIs (`<div>`, `localStorage`, `window`) | `<View>`, AsyncStorage/MMKV | `tsc` with RN types; run on device/emulator |
| Bare-RN steps in Expo; libraries incompatible with New Architecture | `npx expo install`, config plugins | `npx expo-doctor` |
| Native config forgotten (`pod install`, permissions) | update native projects | CI build for iOS + Android |
| `EXPO_PUBLIC_*` secrets (public by design) | server-side | gitleaks; review env names |
