# Java / Kotlin (Spring, Android shared code)

## Frequent AI mistakes
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| Boot 2 / `javax.*` in Boot 3+, `WebSecurityConfigurerAdapter` | `jakarta.*`, `SecurityFilterChain` bean | `./gradlew build` / `mvn verify`; OpenRewrite (tool verified; exact Boot 3 recipe ID UNVERIFIED) |
| String-built JPQL/JDBC, `new Random()` tokens, XXE-prone parsers | named params, `SecureRandom`, disallow DOCTYPE | SpotBugs + FindSecBugs, Semgrep `p/java` |
| `@Transactional` self-invocation / on private methods / swallowed exception | call through the proxy; rethrow | Testcontainers rollback test |
| N+1 via lazy loading | `JOIN FETCH` / `@EntityGraph` / batch size | query-count assertion (Hibernate statistics) |
| `Optional.get()` unchecked, unclosed streams | `orElseThrow`, try-with-resources | Error Prone `OptionalNotPresent`, `StreamResourceLeak`, `MustBeClosedChecker` + NullAway (**"OptionalGetWithoutIsPresent" is an IntelliJ inspection, not Error Prone**) |
| Java 8 style on 17+ | records, pattern matching, switch expressions, text blocks | Error Prone `PatternMatchingInstanceof`, `StatementSwitchToExpressionSwitch`, `StringConcatToTextBlock` |
| Kotlin `!!`, `GlobalScope`, blocking in coroutines | safe calls, structured concurrency, injected dispatcher | detekt (below); `allWarningsAsErrors` |

## Error Prone (verified bug patterns)
`FutureReturnValueIgnored`, `ReturnValueIgnored` · `StringSplitter` · `JdkObsolete` (Vector/Hashtable/LinkedList/StringBuffer) · `JavaUtilDate`, `JavaTimeDefaultTimeZone` · `DefaultCharset` · `CatchAndPrintStackTrace`, `EmptyCatch` · `BoxedPrimitiveEquality`, `ReferenceEquality` · `MissingOverride`, `EqualsHashCode`.

## detekt 2.0 (verified)
`UnsafeCallOnNullableType`, `UnnecessaryNotNullOperator` · `LateinitUsage` · `GlobalCoroutineUsage` · `InjectDispatcher` · `SleepInsteadOfDelay` · `RedundantSuspendModifier`, `SuspendFunWithFlowReturnType`, `SuspendFunSwallowedCancellation` · `TooGenericExceptionCaught`, `SwallowedException`, `PrintStackTrace` · `UseDataClass`.
UNVERIFIED on the 2.0-alpha pages: `UseCheckOrError`, `UseRequire`, `UseOrEmpty`, `UseIsNullOrEmpty`, `CouldBeSequence`, `DoubleMutabilityForCollection`, `ForEachOnRange`, `ArrayPrimitive`.

## Performance
Boxing in streams (`IntStream`), connection/`HttpClient` per call (pool), JPA N+1, unclosed resources (Sonar found resource leaks across all 6 LLMs tested), `runBlocking` inside coroutines. Tools: JFR/JMC, async-profiler, JMH. See [../performance.md](../performance.md).
