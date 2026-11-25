package de.roombook.web;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebMvcConfig implements WebMvcConfigurer {
    private final NoticeInterceptor noticeInterceptor;

    public WebMvcConfig(NoticeInterceptor noticeInterceptor) { this.noticeInterceptor = noticeInterceptor; }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(noticeInterceptor).excludePathPatterns("/api/**", "/css/**", "/v3/**", "/swagger-ui/**");
    }
}
