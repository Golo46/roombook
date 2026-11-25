# ---- Build-Stufe: kompiliert die Anwendung mit Maven -------------------------
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build
COPY pom.xml .
RUN mvn -B -q dependency:go-offline
COPY src ./src
RUN mvn -B -q -DskipTests package

# ---- Laufzeit-Stufe ----------------------------------------------------------
FROM eclipse-temurin:21-jre
ENV TZ=Europe/Berlin
RUN groupadd --system roombook && useradd --system --gid roombook roombook
WORKDIR /app
COPY --from=build /build/target/roombook.jar /app/roombook.jar
USER roombook
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-Duser.timezone=Europe/Berlin", "-jar", "/app/roombook.jar"]
