FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -B dependency:go-offline
COPY src ./src
RUN mvn -B clean package -DskipTests

FROM eclipse-temurin:21-jre AS runtime
WORKDIR /app
# Crear un grupo y un usuario para ejecutar la aplicación
RUN groupadd --system tradelens \
    && useradd --system --gid tradelens --no-create-home tradelens

COPY --from=build --chmod=0444 /app/target/backend-*.jar /app/app.jar
USER tradelens
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
