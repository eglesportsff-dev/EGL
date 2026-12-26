package com.freefire.tournament.controller;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class HealthPingController {

    @RequestMapping(value = { "/", "/ping", "/api/ping" }, method = { RequestMethod.GET, RequestMethod.HEAD })
    public ResponseEntity<Map<String, String>> ping() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(Map.of("status", "ok"));
    }
}
